-- Resource references are stored for future playback, but must be valid HTTPS locations.
alter table ezra_demo.course_lessons add constraint lesson_resource_https_host check
 (content_type='article' or content_url ~ '^https://[^/[:space:]]+(/.*)?$');
