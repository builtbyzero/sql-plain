export const EXAMPLES = [
  {
    name: "Top customers by revenue",
    sql: `SELECT
  c.id,
  c.name,
  SUM(o.total) AS revenue,
  COUNT(o.id) AS order_count
FROM customers c
JOIN orders o ON o.customer_id = c.id
WHERE o.created_at >= '2024-01-01'
  AND o.status = 'paid'
GROUP BY c.id, c.name
HAVING SUM(o.total) > 1000
ORDER BY revenue DESC
LIMIT 25;`,
  },
  {
    name: "Find duplicate emails",
    sql: `SELECT email, COUNT(*) AS dupes
FROM users
GROUP BY email
HAVING COUNT(*) > 1
ORDER BY dupes DESC;`,
  },
  {
    name: "Bulk price update",
    sql: `UPDATE products
SET price = price * 1.05,
    updated_at = NOW()
WHERE category_id = 7
  AND price < 100;`,
  },
];
