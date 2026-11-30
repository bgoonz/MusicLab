-- Free AI requests for everything except building tools (lesson notes, the practice planner).
ALTER TABLE free_users ADD COLUMN assists INTEGER NOT NULL DEFAULT 0;
