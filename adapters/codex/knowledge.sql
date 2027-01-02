-- Bind a local project, its primary root, a Unix start time and comma-separated report IDs.
-- Keep uncertain rows in scope only to signal incomplete coverage, never to read them.
WITH scoped AS (
  SELECT id, cwd, archived, updated_at, project_id,
         NULLIF(source, '') AS client, NULLIF(thread_source, '') AS origin
  FROM threads
  WHERE cwd COLLATE BINARY = :root
    AND :project <> ''
    AND (project_id IS NULL OR project_id = :project)
    AND :excluded <> ''
    AND instr(',' || :excluded || ',', ',' || id || ',') = 0
    AND (updated_at >= :since OR updated_at IS NULL)
    AND agent_nickname IS NULL
    AND attached_thread_parent_id IS NULL
), desktop AS (
  SELECT * FROM scoped
  WHERE (client = 'vscode' OR client IS NULL)
    AND (origin IN ('user', 'agent_created_thread') OR origin IS NULL)
)
SELECT id, cwd, archived, updated_at, project_id, 'candidate' AS coverage
FROM desktop
WHERE client IS NOT NULL AND origin IS NOT NULL AND typeof(updated_at) = 'integer'
UNION ALL
SELECT NULL, :root, NULL, NULL, NULL, 'UNKNOWN'
WHERE EXISTS (
  SELECT 1 FROM desktop
  WHERE client IS NULL OR origin IS NULL OR typeof(updated_at) <> 'integer'
)
ORDER BY updated_at DESC, id;
