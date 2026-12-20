-- Unified authoring data. Existing course, assignment, progress and practice keys are unchanged.
create table ezra_demo.course_categories (
 id text primary key check (id ~ '^[a-z][a-z0-9-]{0,79}$'),
 name text not null check (length(btrim(name)) between 1 and 120),
 description text not null default '', archived boolean not null default false
);
create unique index course_categories_name on ezra_demo.course_categories (lower(name));
alter table ezra_demo.courses add column category_id text references ezra_demo.course_categories(id),
 add column publication_status text not null default 'draft' check (publication_status in ('draft','published','archived')),
 add column thumbnail_url text,
 add column level text check (level in ('beginner','intermediate','advanced')),
 add column skills text[] not null default '{}',
 add column assessment_required boolean not null default false,
 add column passing_percent integer check (passing_percent between 1 and 100);
alter table ezra_demo.courses add constraint course_assessment_settings check ((assessment_required and passing_percent is not null) or (not assessment_required and passing_percent is null));
create table ezra_demo.course_modules (
 course_id text not null references ezra_demo.courses(id) on delete restrict,
 id text not null check (id ~ '^[a-z][a-z0-9-]{0,79}$'),
 title text not null check (length(btrim(title)) between 1 and 200),
 position integer not null check (position >= 0),
 primary key(course_id,id), unique(course_id,position)
);
create table ezra_demo.course_lessons (
 course_id text not null, module_id text not null,
 id text not null check (id ~ '^[a-z][a-z0-9-]{0,79}$'),
 title text not null check (length(btrim(title)) between 1 and 200),
 position integer not null check (position >= 0), minutes integer not null check (minutes between 1 and 1440),
 objective text not null default '', teaching text not null default '', example text not null default '',
 practice_question text not null default '', practice_answer text not null default '', code text,
 primary key(course_id,id), unique(course_id,module_id,position),
 foreign key(course_id,module_id) references ezra_demo.course_modules(course_id,id) on delete restrict
);
create table ezra_demo.course_assessments (
 course_id text primary key references ezra_demo.courses(id) on delete restrict,
 title text not null check (length(btrim(title)) between 1 and 200),
 max_attempts integer check (max_attempts between 1 and 100)
);
create table ezra_demo.course_questions (
 course_id text not null references ezra_demo.course_assessments(course_id) on delete restrict,
 id text not null check (id ~ '^[a-z][a-z0-9-]{0,79}$'),
 prompt text not null check (length(btrim(prompt)) > 0), position integer not null check(position >= 0),
 primary key(course_id,id), unique(course_id,position)
);
create table ezra_demo.course_answer_options (
 course_id text not null, question_id text not null,
 id text not null check (id ~ '^[a-z][a-z0-9-]{0,79}$'),
 label text not null check(length(btrim(label)) > 0), position integer not null check(position >= 0),
 is_correct boolean not null default false,
 primary key(course_id,question_id,id), unique(course_id,question_id,position),
 foreign key(course_id,question_id) references ezra_demo.course_questions(course_id,id) on delete restrict
);
create table ezra_demo.optional_course_enrolments (
 user_id text not null references ezra_demo.learning_plans(user_id) on delete restrict,
 course_id text not null references ezra_demo.courses(id) on delete restrict,
 enrolled_at timestamptz not null default now(), primary key(user_id,course_id)
);
-- Stored results never change the existing practice certificate or project access rules.
create table ezra_demo.course_assessment_attempts (
 id uuid primary key default gen_random_uuid(), user_id text not null references ezra_demo.learning_plans(user_id) on delete restrict,
 course_id text not null references ezra_demo.course_assessments(course_id) on delete restrict,
 score_percent integer not null check(score_percent between 0 and 100), passed boolean not null,
 submitted_at timestamptz not null default now()
);
create table ezra_demo.course_lesson_progress (
 user_id text not null references ezra_demo.learning_plans(user_id) on delete restrict,
 course_id text not null, lesson_id text not null, completed_at timestamptz not null default now(),
 primary key(user_id,course_id,lesson_id),
 foreign key(course_id,lesson_id) references ezra_demo.course_lessons(course_id,id) on delete restrict
);
create function ezra_demo.validate_course_publication(target text) returns void language plpgsql as $$
declare c ezra_demo.courses%rowtype;
begin
 select * into c from ezra_demo.courses where id=target;
 if c.id is null then raise exception 'Unknown course'; end if;
 if length(btrim(c.title))=0 or length(btrim(c.description))=0 or c.category_id is null or
    exists(select 1 from ezra_demo.course_categories where id=c.category_id and archived) then
   raise exception 'Course metadata or category is incomplete'; end if;
 if not exists(select 1 from ezra_demo.course_modules where course_id=target) or
    not exists(select 1 from ezra_demo.course_lessons where course_id=target and length(btrim(teaching))>0) then
   raise exception 'Course needs a module and playable lesson'; end if;
 if c.assessment_required and (not exists(select 1 from ezra_demo.course_assessments where course_id=target) or
    not exists(select 1 from ezra_demo.course_questions where course_id=target) or
    exists(select 1 from ezra_demo.course_questions q where q.course_id=target and
      ((select count(*) from ezra_demo.course_answer_options o where o.course_id=q.course_id and o.question_id=q.id)<2 or
       (select count(*) from ezra_demo.course_answer_options o where o.course_id=q.course_id and o.question_id=q.id and o.is_correct)<>1))) then
   raise exception 'Course assessment is incomplete'; end if;
end $$;
create function ezra_demo.check_course_publication() returns trigger language plpgsql as $$
begin
 if new.publication_status='published' and (old.publication_status is distinct from 'published' or new.category_id is distinct from old.category_id or new.assessment_required is distinct from old.assessment_required) then
   perform ezra_demo.validate_course_publication(new.id);
 end if;
 return new;
end $$;
create trigger course_publish_check after update on ezra_demo.courses for each row execute function ezra_demo.check_course_publication();
create function ezra_demo.check_optional_enrolment() returns trigger language plpgsql as $$
begin
 if not exists(select 1 from ezra_demo.courses c join ezra_demo.learning_plans p on p.user_id=new.user_id where c.id=new.course_id and c.publication_status='published' and p.assessment_complete and (c.package_id is null or exists(select 1 from ezra_demo.entitlements e where e.user_id=new.user_id and e.package_id=c.package_id and e.status='active'))) then
   raise exception 'Course is not open for enrolment or student is ineligible'; end if;
 return new;
end $$;
create trigger optional_enrolment_check before insert on ezra_demo.optional_course_enrolments for each row execute function ezra_demo.check_optional_enrolment();
-- New authoring tables are server-only. Student reads use explicit server projections that omit is_correct.
revoke all on ezra_demo.course_categories,ezra_demo.course_modules,ezra_demo.course_lessons,ezra_demo.course_assessments,ezra_demo.course_questions,ezra_demo.course_answer_options,ezra_demo.optional_course_enrolments,ezra_demo.course_assessment_attempts,ezra_demo.course_lesson_progress from public,anon,authenticated;
grant select,insert,update,delete on ezra_demo.course_categories,ezra_demo.course_modules,ezra_demo.course_lessons,ezra_demo.course_assessments,ezra_demo.course_questions,ezra_demo.course_answer_options to ezra_checkout;
grant select,insert on ezra_demo.optional_course_enrolments,ezra_demo.course_assessment_attempts,ezra_demo.course_lesson_progress to ezra_checkout;
alter table ezra_demo.course_categories enable row level security;
alter table ezra_demo.course_modules enable row level security;
alter table ezra_demo.course_lessons enable row level security;
alter table ezra_demo.course_assessments enable row level security;
alter table ezra_demo.course_questions enable row level security;
alter table ezra_demo.course_answer_options enable row level security;
alter table ezra_demo.optional_course_enrolments enable row level security;
alter table ezra_demo.course_assessment_attempts enable row level security;
alter table ezra_demo.course_lesson_progress enable row level security;
create policy category_admin on ezra_demo.course_categories for all to ezra_checkout using(ezra_demo.directory_actor()='admin') with check(ezra_demo.directory_actor()='admin');
create policy category_student on ezra_demo.course_categories for select to ezra_checkout using(ezra_demo.directory_actor()='student' and not archived);
create policy module_admin on ezra_demo.course_modules for all to ezra_checkout using(ezra_demo.directory_actor()='admin') with check(ezra_demo.directory_actor()='admin');
create policy lesson_admin on ezra_demo.course_lessons for all to ezra_checkout using(ezra_demo.directory_actor()='admin') with check(ezra_demo.directory_actor()='admin');
create policy assessment_admin on ezra_demo.course_assessments for all to ezra_checkout using(ezra_demo.directory_actor()='admin') with check(ezra_demo.directory_actor()='admin');
create policy question_admin on ezra_demo.course_questions for all to ezra_checkout using(ezra_demo.directory_actor()='admin') with check(ezra_demo.directory_actor()='admin');
create policy answer_admin on ezra_demo.course_answer_options for all to ezra_checkout using(ezra_demo.directory_actor()='admin') with check(ezra_demo.directory_actor()='admin');
create policy module_student on ezra_demo.course_modules for select to ezra_checkout using(ezra_demo.directory_actor()='student' and exists(select 1 from ezra_demo.courses c where c.id=course_id and (exists(select 1 from ezra_demo.optional_course_enrolments oe where oe.course_id=c.id and oe.user_id=ezra_demo.directory_user()) or exists(select 1 from ezra_demo.course_assignments a where a.course_id=c.id and a.user_id=ezra_demo.directory_user()) or exists(select 1 from ezra_profiles.student_practice p where p.course_id=c.id and p.student_id=ezra_demo.directory_user()))));
create policy lesson_student on ezra_demo.course_lessons for select to ezra_checkout using(ezra_demo.directory_actor()='student' and exists(select 1 from ezra_demo.courses c where c.id=course_id and (exists(select 1 from ezra_demo.optional_course_enrolments oe where oe.course_id=c.id and oe.user_id=ezra_demo.directory_user()) or exists(select 1 from ezra_demo.course_assignments a where a.course_id=c.id and a.user_id=ezra_demo.directory_user()) or exists(select 1 from ezra_profiles.student_practice p where p.course_id=c.id and p.student_id=ezra_demo.directory_user()))));
create policy optional_owner on ezra_demo.optional_course_enrolments for select to ezra_checkout using(ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user());
create policy optional_insert on ezra_demo.optional_course_enrolments for insert to ezra_checkout with check(ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user());
create policy optional_admin on ezra_demo.optional_course_enrolments for select to ezra_checkout using(ezra_demo.directory_actor()='admin');
create policy attempts_owner on ezra_demo.course_assessment_attempts for select to ezra_checkout using(ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user());
create policy attempts_insert on ezra_demo.course_assessment_attempts for insert to ezra_checkout with check(ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user());
create policy attempts_admin on ezra_demo.course_assessment_attempts for select to ezra_checkout using(ezra_demo.directory_actor()='admin');
create policy lessons_owner on ezra_demo.course_lesson_progress for select to ezra_checkout using(ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user());
create policy lessons_insert on ezra_demo.course_lesson_progress for insert to ezra_checkout with check(ezra_demo.directory_actor()='student' and user_id=ezra_demo.directory_user());
create policy lessons_admin on ezra_demo.course_lesson_progress for select to ezra_checkout using(ezra_demo.directory_actor()='admin');

-- Content is edited in draft, then validated at publication. Archiving retains old progress.
create function ezra_demo.guard_published_content() returns trigger language plpgsql as $$
declare target text;
begin
 target:=coalesce(new.course_id,old.course_id);
 if exists(select 1 from ezra_demo.courses where id=target and publication_status='published') then
   raise exception 'Move the course to draft before editing content';
 end if;
 return coalesce(new,old);
end $$;
create trigger guard_modules before insert or update or delete on ezra_demo.course_modules for each row execute function ezra_demo.guard_published_content();
create trigger guard_lessons before insert or update or delete on ezra_demo.course_lessons for each row execute function ezra_demo.guard_published_content();
create trigger guard_assessments before insert or update or delete on ezra_demo.course_assessments for each row execute function ezra_demo.guard_published_content();
create trigger guard_questions before insert or update or delete on ezra_demo.course_questions for each row execute function ezra_demo.guard_published_content();
create trigger guard_options before insert or update or delete on ezra_demo.course_answer_options for each row execute function ezra_demo.guard_published_content();
