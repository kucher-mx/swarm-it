-- Synthetic index deliberately lacks title, preview and message columns.
CREATE TABLE threads (
  id TEXT, cwd TEXT, archived INTEGER, updated_at INTEGER, project_id TEXT,
  source TEXT DEFAULT 'vscode', thread_source TEXT DEFAULT 'user',
  agent_nickname TEXT, attached_thread_parent_id TEXT
);
INSERT INTO threads(id,cwd,archived,updated_at) VALUES
 ('active','/work/shop',0,101),
 ('archive','/work/shop',1,100),
 ('report','/work/shop',0,110),
 ('wrong-project','/work/shop',0,110),
 ('old','/work/shop',0,99),
 ('other','/work/portal',0,101),
 ('similar','/work/shop-copy',0,101),
 ('nested','/work/shop/private',0,101),
 ('unknown',NULL,0,101),
 ('agent','/work/shop',0,101),
 ('automation','/work/shop',0,101),
 ('child','/work/shop',0,101),
 ('missing','/work/shop',0,101),
 ('test','/work/shop',0,101);
UPDATE threads SET agent_nickname='Reviewer' WHERE id='agent';
UPDATE threads SET thread_source='automation' WHERE id='automation';
UPDATE threads SET attached_thread_parent_id='active' WHERE id='child';
UPDATE threads SET thread_source=NULL WHERE id='missing';
UPDATE threads SET source='exec' WHERE id='test';
UPDATE threads SET thread_source='agent_created_thread' WHERE id='archive';
UPDATE threads SET project_id='another' WHERE id='wrong-project';
UPDATE threads SET project_id='shop' WHERE id='active';
