SELECT
  experiment_arm,
  COUNT(*) AS signups,
  SUM(activated) AS first_deposits,
  ROUND(100.0 * SUM(activated) / COUNT(*), 2) AS activation_pct,
  ROUND(100.0 * SUM(d7_retained) / COUNT(*), 2) AS d7_retention_pct,
  ROUND(100.0 * SUM(opted_out) / COUNT(*), 2) AS opt_out_pct
FROM synthetic_users
GROUP BY experiment_arm
ORDER BY d7_retention_pct DESC;
