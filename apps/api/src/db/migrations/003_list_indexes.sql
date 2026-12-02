CREATE INDEX issues_created_id ON issues(created_at DESC, id DESC);
CREATE INDEX issues_area_created_id ON issues(area_id, created_at DESC, id DESC);
CREATE INDEX schedules_date_time ON supply_schedules(date, start_time, id);
CREATE INDEX quality_created_id ON water_quality_results(created_at DESC, id DESC);
