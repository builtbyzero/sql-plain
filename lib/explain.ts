import { Parser } from "node-sql-parser";

export type ExplanationSection = {
  id: string;
  title: string;
  body: string;
  details?: string[];
};

export type ProHint = {
  kind: "perf" | "dialect" | "complexity" | "export";
  title: string;
  body: string;
};

export type Explanation = {
  ok: boolean;
  summary: string;
  statementType: string;
  sections: ExplanationSection[];
  proHints: ProHint[];
  complexityScore: number; // 0-10
  warning?: string;
};

const parser = new Parser();

const DIALECTS = ["MySQL", "PostgresQL", "MariaDB", "Sqlite", "TransactSQL"] as const;

function tryParse(sql: string): { ast: any | null; dialect: string | null; error?: string } {
  let lastErr = "";
  for (const d of DIALECTS) {
    try {
      const ast = parser.astify(sql, { database: d });
      return { ast, dialect: d };
    } catch (e: any) {
      lastErr = e?.message || String(e);
    }
  }
  return { ast: null, dialect: null, error: lastErr };
}

function asArray<T>(x: T | T[] | null | undefined): T[] {
  if (x == null) return [];
  return Array.isArray(x) ? x : [x];
}

function colRef(c: any): string {
  if (!c) return "?";
  if (typeof c === "string") return c;
  if (c.type === "column_ref") {
    const t = c.table ? `${c.table}.` : "";
    return `${t}${c.column === "*" ? "*" : c.column}`;
  }
  if (c.type === "star") return "*";
  if (c.type === "aggr_func") {
    const arg = c.args?.expr ? colRef(c.args.expr) : "*";
    return `${c.name}(${arg})`;
  }
  if (c.type === "function") {
    const name = c.name?.name?.[0]?.value || c.name || "fn";
    const args = (c.args?.value || []).map(colRef).join(", ");
    return `${name}(${args})`;
  }
  if (c.type === "binary_expr") {
    return `${colRef(c.left)} ${c.operator} ${colRef(c.right)}`;
  }
  if (c.type === "number" || c.type === "single_quote_string" || c.type === "string") {
    return String(c.value);
  }
  if (c.type === "expr_list") {
    return `(${(c.value || []).map(colRef).join(", ")})`;
  }
  if (c.expr) return colRef(c.expr);
  return c.column || c.value || "?";
}

function describeCondition(cond: any): string {
  if (!cond) return "";
  if (cond.type === "binary_expr") {
    const op = cond.operator;
    if (op === "AND" || op === "OR") {
      return `${describeCondition(cond.left)} ${op.toLowerCase()} ${describeCondition(cond.right)}`;
    }
    const left = colRef(cond.left);
    const right = colRef(cond.right);
    const human: Record<string, string> = {
      "=": "equals",
      "!=": "is not equal to",
      "<>": "is not equal to",
      ">": "is greater than",
      "<": "is less than",
      ">=": "is greater than or equal to",
      "<=": "is less than or equal to",
      "LIKE": "matches the pattern",
      "NOT LIKE": "does not match",
      "IN": "is one of",
      "NOT IN": "is not one of",
      "IS": "is",
      "IS NOT": "is not",
      "BETWEEN": "is between",
    };
    return `${left} ${human[op] || op.toLowerCase()} ${right}`;
  }
  if (cond.type === "unary_expr") {
    return `${cond.operator} ${describeCondition(cond.expr)}`;
  }
  return colRef(cond);
}

function explainSelect(ast: any): ExplanationSection[] {
  const sections: ExplanationSection[] = [];

  // SELECT
  const cols = asArray(ast.columns);
  const colDescs = cols.map((c: any) => {
    if (c === "*" || (c && c.expr && c.expr.type === "star")) return "every column (*)";
    const ref = colRef(c.expr ?? c);
    const alias = c.as ? ` as “${c.as}”` : "";
    return `${ref}${alias}`;
  });
  sections.push({
    id: "select",
    title: "SELECT — what to return",
    body: cols.length === 0
      ? "No columns selected."
      : `Returns ${colDescs.length} ${colDescs.length === 1 ? "expression" : "expressions"}.`,
    details: colDescs,
  });

  // FROM + JOINs
  const from = asArray(ast.from);
  if (from.length > 0) {
    const base = from[0];
    const baseName = base.table ? (base.as ? `${base.table} (aliased as ${base.as})` : base.table) : "(subquery)";
    const details: string[] = [`Base table: ${baseName}`];
    for (let i = 1; i < from.length; i++) {
      const j = from[i];
      const joinType = j.join || "JOIN";
      const onDesc = j.on ? ` where ${describeCondition(j.on)}` : "";
      const t = j.table ? (j.as ? `${j.table} (as ${j.as})` : j.table) : "(subquery)";
      details.push(`${joinType} ${t}${onDesc}`);
    }
    sections.push({
      id: "from",
      title: `FROM — data sources${from.length > 1 ? ` & ${from.length - 1} join${from.length > 2 ? "s" : ""}` : ""}`,
      body: from.length === 1
        ? `Reads rows from ${baseName}.`
        : `Combines ${from.length} tables via ${from.length - 1} join${from.length > 2 ? "s" : ""}.`,
      details,
    });
  }

  // WHERE
  if (ast.where) {
    sections.push({
      id: "where",
      title: "WHERE — row filters",
      body: `Keeps only rows where ${describeCondition(ast.where)}.`,
    });
  }

  // GROUP BY
  if (ast.groupby) {
    const groupCols = asArray(ast.groupby.columns ?? ast.groupby);
    sections.push({
      id: "groupby",
      title: "GROUP BY — aggregation buckets",
      body: `Groups rows by ${groupCols.map(colRef).join(", ")} so aggregate functions (COUNT, SUM, AVG…) run per group.`,
    });
  }

  // HAVING
  if (ast.having) {
    sections.push({
      id: "having",
      title: "HAVING — filter on aggregates",
      body: `After grouping, keeps only groups where ${describeCondition(ast.having)}.`,
    });
  }

  // ORDER BY
  if (ast.orderby) {
    const orders = asArray(ast.orderby).map((o: any) => `${colRef(o.expr)} ${o.type || "ASC"}`);
    sections.push({
      id: "orderby",
      title: "ORDER BY — result ordering",
      body: `Sorts the final rows by ${orders.join(", then by ")}.`,
    });
  }

  // LIMIT
  if (ast.limit) {
    const seps = ast.limit.seperator || ast.limit.separator;
    const vals = asArray(ast.limit.value).map((v: any) => v.value);
    let body = "";
    if (seps === "offset" && vals.length === 2) {
      body = `Returns at most ${vals[0]} rows, starting at offset ${vals[1]}.`;
    } else if (vals.length === 2) {
      body = `Returns at most ${vals[1]} rows, skipping the first ${vals[0]}.`;
    } else {
      body = `Returns at most ${vals[0]} rows.`;
    }
    sections.push({ id: "limit", title: "LIMIT — row cap", body });
  }

  return sections;
}

function explainInsert(ast: any): ExplanationSection[] {
  const table = ast.table?.[0]?.table || "(unknown)";
  const cols = (ast.columns || []).join(", ") || "all columns (positional)";
  const valueRows = asArray(ast.values).length;
  return [
    {
      id: "target",
      title: "INSERT — target",
      body: `Inserts new rows into ${table}.`,
      details: [`Columns: ${cols}`],
    },
    {
      id: "values",
      title: "Rows being inserted",
      body: valueRows > 0
        ? `${valueRows} row${valueRows === 1 ? "" : "s"} provided.`
        : "Values come from a subquery or SET clause.",
    },
  ];
}

function explainUpdate(ast: any): ExplanationSection[] {
  const table = asArray(ast.table).map((t: any) => t.table).join(", ");
  const sets = (ast.set || []).map((s: any) => `${s.column} → ${colRef(s.value)}`);
  const sections: ExplanationSection[] = [
    {
      id: "target",
      title: "UPDATE — target table",
      body: `Modifies rows in ${table}.`,
    },
    {
      id: "set",
      title: "SET — columns being changed",
      body: `${sets.length} column${sets.length === 1 ? "" : "s"} updated.`,
      details: sets,
    },
  ];
  if (ast.where) {
    sections.push({
      id: "where",
      title: "WHERE — which rows",
      body: `Only rows where ${describeCondition(ast.where)} are updated.`,
    });
  } else {
    sections.push({
      id: "where",
      title: "WHERE — which rows",
      body: "⚠️ No WHERE clause — every row in the table will be updated.",
    });
  }
  return sections;
}

function explainDelete(ast: any): ExplanationSection[] {
  const table = asArray(ast.from).map((t: any) => t.table).join(", ");
  const sections: ExplanationSection[] = [
    {
      id: "target",
      title: "DELETE — target table",
      body: `Removes rows from ${table}.`,
    },
  ];
  if (ast.where) {
    sections.push({
      id: "where",
      title: "WHERE — which rows",
      body: `Only rows where ${describeCondition(ast.where)} are deleted.`,
    });
  } else {
    sections.push({
      id: "where",
      title: "WHERE — which rows",
      body: "⚠️ No WHERE clause — every row in the table will be deleted.",
    });
  }
  return sections;
}

function explainCreate(ast: any): ExplanationSection[] {
  if (ast.keyword === "table") {
    const table = ast.table?.[0]?.table || "(unknown)";
    const defs = (ast.create_definitions || []).map((d: any) => {
      if (d.column) {
        const name = d.column?.column || d.column;
        const dt = d.definition?.dataType || "";
        const nn = d.nullable?.value === "not null" ? " NOT NULL" : "";
        return `${name} ${dt}${nn}`;
      }
      if (d.constraint_type) {
        return `constraint: ${d.constraint_type}`;
      }
      return JSON.stringify(d);
    });
    return [
      {
        id: "create",
        title: `CREATE TABLE — ${table}`,
        body: `Creates a new table called ${table} with ${defs.length} column${defs.length === 1 ? "" : "s"}.`,
        details: defs,
      },
    ];
  }
  return [{ id: "create", title: "CREATE", body: `Creates a ${ast.keyword}.` }];
}

function computeComplexity(ast: any): number {
  if (!ast) return 0;
  let score = 1;
  const from = asArray(ast.from);
  score += Math.max(0, from.length - 1) * 1.5; // joins
  if (ast.where) score += 1;
  if (ast.groupby) score += 1.5;
  if (ast.having) score += 1;
  if (ast.orderby) score += 0.5;
  if (ast.limit) score += 0.25;
  // subqueries
  const json = JSON.stringify(ast);
  const subq = (json.match(/"type":"select"/g) || []).length - 1;
  score += subq * 2;
  return Math.min(10, Math.round(score * 10) / 10);
}

function computeProHints(ast: any, sql: string, dialect: string | null): ProHint[] {
  const hints: ProHint[] = [];
  if (!ast) return hints;
  // SELECT * warning
  const cols = asArray(ast.columns);
  const hasStar = cols.some((c: any) => c === "*" || (c?.expr && c.expr.type === "star"));
  if (hasStar) {
    hints.push({
      kind: "perf",
      title: "SELECT * detected",
      body: "Listing columns explicitly is faster, hides downstream breakage when schemas change, and lets the planner skip unused columns.",
    });
  }
  // Missing WHERE on UPDATE/DELETE
  if ((ast.type === "update" || ast.type === "delete") && !ast.where) {
    hints.push({
      kind: "perf",
      title: "No WHERE on " + ast.type.toUpperCase(),
      body: "Will affect every row. If intentional, fine — if not, this is a foot-gun. Wrap in a transaction and add a LIMIT in dev.",
    });
  }
  // LIKE with leading wildcard
  if (/LIKE\s+['"]%[^'"]/i.test(sql)) {
    hints.push({
      kind: "perf",
      title: "Leading-wildcard LIKE",
      body: "LIKE '%foo' can't use a normal B-tree index. Consider full-text search, a trigram index (Postgres pg_trgm), or reverse-indexed column.",
    });
  }
  // ORDER BY without LIMIT
  if (ast.orderby && !ast.limit) {
    hints.push({
      kind: "perf",
      title: "ORDER BY without LIMIT",
      body: "Sorting the entire result set is wasteful if the consumer only needs a few rows. Add LIMIT or a window function.",
    });
  }
  // JOIN heuristic — many joins → check indexes
  const from = asArray(ast.from);
  if (from.length >= 4) {
    hints.push({
      kind: "perf",
      title: `${from.length - 1} joins — index hint`,
      body: "Heavy joins benefit from indexes on every join column. Run EXPLAIN to verify the planner isn't doing nested loops on a wide table.",
    });
  }
  // Dialect note
  if (dialect) {
    hints.push({
      kind: "dialect",
      title: `Parsed as ${dialect}`,
      body:
        dialect === "MySQL"
          ? "Postgres differs on: case-sensitive identifiers (Postgres lowercases unquoted), no backticks (use double-quotes), RETURNING clause supported, no implicit GROUP BY column tolerance."
          : dialect === "PostgresQL"
          ? "MySQL differs on: backticks for identifiers, ENGINE=InnoDB on CREATE, no RETURNING (use LAST_INSERT_ID), looser GROUP BY rules without ONLY_FULL_GROUP_BY."
          : dialect === "Sqlite"
          ? "SQLite is dynamically typed (type affinity, not strict). RIGHT/FULL OUTER JOIN unsupported in older versions; no native DATE type."
          : "Watch for vendor-specific functions, quoting, and reserved words when porting.",
    });
  }
  // complexity
  const complexity = computeComplexity(ast);
  hints.push({
    kind: "complexity",
    title: `Complexity score: ${complexity} / 10`,
    body:
      complexity < 3
        ? "Simple query — should run in milliseconds on indexed tables."
        : complexity < 6
        ? "Moderate complexity. Check that join columns and WHERE predicates have indexes."
        : "High complexity. Run EXPLAIN ANALYZE, consider materialized views or a CTE rewrite, and verify the planner statistics are fresh.",
  });
  hints.push({
    kind: "export",
    title: "Export this explanation",
    body: "Download as Markdown or PDF for code reviews, runbooks, and onboarding docs.",
  });
  return hints;
}

export function explain(sql: string): Explanation {
  const trimmed = sql.trim();
  if (!trimmed) {
    return {
      ok: false,
      summary: "",
      statementType: "",
      sections: [],
      proHints: [],
      complexityScore: 0,
      warning: "Paste a SQL query to get started.",
    };
  }
  const { ast, dialect, error } = tryParse(trimmed);
  if (!ast) {
    // Graceful fallback: try to surface keyword summary
    const keyword = (trimmed.match(/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|WITH|TRUNCATE|MERGE)/i) || [])[1];
    return {
      ok: false,
      summary: keyword
        ? `We couldn't fully parse this ${keyword.toUpperCase()} statement — here's what we could read.`
        : "We couldn't parse this query.",
      statementType: keyword?.toUpperCase() || "UNKNOWN",
      sections: [
        {
          id: "raw",
          title: "Best-effort summary",
          body: keyword
            ? `Looks like a ${keyword.toUpperCase()} statement. The parser hit a syntax issue, so detailed breakdown isn't available.`
            : "Couldn't identify the statement type.",
          details: [`Parser said: ${error?.slice(0, 200) || "unknown error"}`],
        },
      ],
      proHints: [],
      complexityScore: 0,
      warning: "Parse failed — explanation is best-effort. Check syntax, semicolons, and that this isn't a vendor-only construct.",
    };
  }

  const root = Array.isArray(ast) ? ast[0] : ast;
  let sections: ExplanationSection[] = [];
  let summary = "";
  const t = root.type;
  switch (t) {
    case "select":
      sections = explainSelect(root);
      summary = "A SELECT query that reads rows from one or more tables and returns a result set.";
      break;
    case "insert":
      sections = explainInsert(root);
      summary = "An INSERT statement that adds new rows.";
      break;
    case "update":
      sections = explainUpdate(root);
      summary = "An UPDATE statement that modifies existing rows.";
      break;
    case "delete":
      sections = explainDelete(root);
      summary = "A DELETE statement that removes rows.";
      break;
    case "create":
      sections = explainCreate(root);
      summary = `A CREATE ${root.keyword?.toUpperCase() || ""} statement.`;
      break;
    default:
      sections = [{ id: "raw", title: t?.toUpperCase() || "STATEMENT", body: `Statement type: ${t}.` }];
      summary = `A ${t} statement.`;
  }

  return {
    ok: true,
    summary,
    statementType: t?.toUpperCase() || "UNKNOWN",
    sections,
    proHints: computeProHints(root, trimmed, dialect),
    complexityScore: computeComplexity(root),
  };
}
