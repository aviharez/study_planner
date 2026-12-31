-- Study Planner — Initial Database Schema (baseline from Supabase)
-- Ordered cleanly: Schemas -> Tables -> Keys & Indexes -> Functions -> RLS & Policies

-- ============================================================================
-- 1. SCHEMAS
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS private;

-- ============================================================================
-- 2. TABLES
-- ============================================================================

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    display_name text,
    timezone text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.semesters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    onboarding_step smallint DEFAULT 0 NOT NULL,
    setup_payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT semesters_onboarding_step_check CHECK (((onboarding_step >= 0) AND (onboarding_step <= 5)))
);

CREATE TABLE public.krs_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    semester_id uuid NOT NULL,
    user_id uuid NOT NULL,
    storage_path text NOT NULL,
    file_name text NOT NULL,
    mime_type text NOT NULL,
    file_size integer NOT NULL,
    extraction_status text DEFAULT 'manual'::text NOT NULL,
    extraction_source text,
    extraction_confidence numeric,
    ocr_confidence numeric,
    needs_verification boolean DEFAULT false NOT NULL,
    academic_period text,
    total_courses integer,
    total_credits numeric,
    page_count integer,
    extraction_error text,
    extracted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT krs_documents_extraction_confidence_check CHECK (((extraction_confidence >= (0)::numeric) AND (extraction_confidence <= (1)::numeric))),
    CONSTRAINT krs_documents_extraction_source_check CHECK (((extraction_source IS NULL) OR (extraction_source = ANY (ARRAY['pdf-text'::text, 'ocr'::text, 'manual'::text])))),
    CONSTRAINT krs_documents_extraction_status_check CHECK ((extraction_status = ANY (ARRAY['manual'::text, 'pending'::text, 'processing'::text, 'completed'::text, 'failed'::text]))),
    CONSTRAINT krs_documents_file_size_check CHECK (((file_size > 0) AND (file_size <= 10485760))),
    CONSTRAINT krs_documents_mime_type_check CHECK ((mime_type = ANY (ARRAY['application/pdf'::text, 'image/jpeg'::text, 'image/png'::text]))),
    CONSTRAINT krs_documents_ocr_confidence_check CHECK (((ocr_confidence >= (0)::numeric) AND (ocr_confidence <= (1)::numeric))),
    CONSTRAINT krs_documents_page_count_check CHECK (((page_count IS NULL) OR (page_count > 0))),
    CONSTRAINT krs_documents_total_courses_check CHECK (((total_courses IS NULL) OR (total_courses >= 0))),
    CONSTRAINT krs_documents_total_credits_check CHECK (((total_credits IS NULL) OR (total_credits >= (0)::numeric)))
);

CREATE TABLE public.study_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    semester_id uuid NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    source_plan_id uuid,
    adaptation_reason text,
    change_summary jsonb DEFAULT '[]'::jsonb NOT NULL,
    priority_snapshot jsonb NOT NULL,
    capacity_policy jsonb NOT NULL,
    weekly_capacity_minutes integer NOT NULL,
    planning_period_start date NOT NULL,
    planning_period_end date NOT NULL,
    generated_at timestamp with time zone DEFAULT now() NOT NULL,
    preview_acknowledged_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT study_plans_check CHECK ((planning_period_end >= planning_period_start)),
    CONSTRAINT study_plans_status_check CHECK ((status = ANY (ARRAY['active'::text, 'archived'::text]))),
    CONSTRAINT study_plans_weekly_capacity_minutes_check CHECK ((weekly_capacity_minutes >= 0))
);

CREATE TABLE public.study_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    study_plan_id uuid NOT NULL,
    user_id uuid NOT NULL,
    semester_id uuid NOT NULL,
    course_key text NOT NULL,
    course_name text NOT NULL,
    session_key text NOT NULL,
    session_date date NOT NULL,
    start_time time without time zone NOT NULL,
    end_time time without time zone NOT NULL,
    duration_minutes smallint NOT NULL,
    status text DEFAULT 'planned'::text NOT NULL,
    priority_snapshot jsonb NOT NULL,
    study_method text,
    study_goal text,
    explanation text,
    completed_at timestamp with time zone,
    source_session_id uuid,
    change_reason text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT study_sessions_check CHECK ((start_time < end_time)),
    CONSTRAINT study_sessions_duration_minutes_check CHECK (((duration_minutes >= 15) AND (duration_minutes <= 180))),
    CONSTRAINT study_sessions_status_check CHECK ((status = ANY (ARRAY['planned'::text, 'completed'::text, 'partial'::text, 'missed'::text])))
);

CREATE TABLE public.planning_snapshots (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    semester_id uuid NOT NULL,
    reason text DEFAULT 'initial'::text NOT NULL,
    priority_weights jsonb NOT NULL,
    course_factors jsonb NOT NULL,
    availability_snapshot jsonb DEFAULT '[]'::jsonb NOT NULL,
    planning_period_start date NOT NULL,
    planning_period_end date NOT NULL,
    generated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT planning_snapshots_check CHECK ((planning_period_end >= planning_period_start)),
    CONSTRAINT planning_snapshots_reason_check CHECK ((reason = ANY (ARRAY['initial'::text, 'adaptation'::text])))
);

CREATE TABLE public.weekly_evaluations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    semester_id uuid NOT NULL,
    week_start date NOT NULL,
    perceived_load smallint NOT NULL,
    realism text NOT NULL,
    course_key text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT weekly_evaluations_perceived_load_check CHECK (((perceived_load >= 1) AND (perceived_load <= 5))),
    CONSTRAINT weekly_evaluations_realism_check CHECK ((realism = ANY (ARRAY['Ya'::text, 'Sebagian Besar'::text, 'Tidak'::text])))
);

CREATE TABLE public.push_subscriptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    lead_minutes smallint DEFAULT '10'::smallint NOT NULL,
    notify_agendas boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT push_subscriptions_lead_minutes_check CHECK ((lead_minutes = ANY (ARRAY[5, 10, 15])))
);

CREATE TABLE public.notification_logs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    dedupe_key text NOT NULL,
    sent_at timestamp with time zone DEFAULT now() NOT NULL
);

-- ============================================================================
-- 3. PRIMARY KEYS, UNIQUE CONSTRAINTS, INDEXES & FOREIGN KEYS
-- ============================================================================

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_user_id_name_key UNIQUE (user_id, name);

ALTER TABLE ONLY public.krs_documents
    ADD CONSTRAINT krs_documents_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_study_plan_id_session_key_key UNIQUE (study_plan_id, session_key);

ALTER TABLE ONLY public.planning_snapshots
    ADD CONSTRAINT planning_snapshots_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.weekly_evaluations
    ADD CONSTRAINT weekly_evaluations_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.weekly_evaluations
    ADD CONSTRAINT weekly_evaluations_user_id_semester_id_week_start_key UNIQUE (user_id, semester_id, week_start);

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_user_id_endpoint_key UNIQUE (user_id, endpoint);

ALTER TABLE ONLY public.notification_logs
    ADD CONSTRAINT notification_logs_pkey PRIMARY KEY (id);

ALTER TABLE ONLY public.notification_logs
    ADD CONSTRAINT notification_logs_user_id_dedupe_key_key UNIQUE (user_id, dedupe_key);

-- Indexes

CREATE UNIQUE INDEX semesters_one_active_per_user_idx
    ON public.semesters USING btree (user_id) WHERE is_active;

CREATE INDEX krs_documents_user_semester_idx
    ON public.krs_documents USING btree (user_id, semester_id, created_at DESC);

CREATE UNIQUE INDEX study_plans_one_active_per_user_semester_idx
    ON public.study_plans USING btree (user_id, semester_id) WHERE (status = 'active'::text);

CREATE INDEX study_sessions_plan_semester_idx
    ON public.study_sessions USING btree (study_plan_id, semester_id, session_date, start_time);

CREATE INDEX planning_snapshots_user_semester_generated_idx
    ON public.planning_snapshots USING btree (user_id, semester_id, generated_at DESC);

CREATE INDEX weekly_evaluations_semester_idx
    ON public.weekly_evaluations USING btree (semester_id, week_start DESC);

CREATE INDEX push_subscriptions_user_idx
    ON public.push_subscriptions USING btree (user_id);

-- Foreign Keys

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.semesters
    ADD CONSTRAINT semesters_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.krs_documents
    ADD CONSTRAINT krs_documents_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.krs_documents
    ADD CONSTRAINT krs_documents_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_source_plan_id_fkey FOREIGN KEY (source_plan_id) REFERENCES public.study_plans(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_source_session_id_fkey FOREIGN KEY (source_session_id) REFERENCES public.study_sessions(id) ON DELETE SET NULL;

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_study_plan_id_fkey FOREIGN KEY (study_plan_id) REFERENCES public.study_plans(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.study_sessions
    ADD CONSTRAINT study_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.planning_snapshots
    ADD CONSTRAINT planning_snapshots_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.planning_snapshots
    ADD CONSTRAINT planning_snapshots_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.weekly_evaluations
    ADD CONSTRAINT weekly_evaluations_semester_id_fkey FOREIGN KEY (semester_id) REFERENCES public.semesters(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.weekly_evaluations
    ADD CONSTRAINT weekly_evaluations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

ALTER TABLE ONLY public.notification_logs
    ADD CONSTRAINT notification_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- ============================================================================
-- 4. FUNCTIONS
-- ============================================================================

CREATE FUNCTION private.user_owns_study_plan(candidate_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1
    from public.study_plans p
    join public.semesters s on s.id = p.semester_id
    where p.id = candidate_id
      and p.user_id = (select auth.uid())
      and s.user_id = (select auth.uid())
  );
$$;

CREATE FUNCTION private.user_owns_study_session(candidate_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  select exists (
    select 1
    from public.study_sessions ss
    join public.study_plans p on p.id = ss.study_plan_id
    join public.semesters s on s.id = p.semester_id
    where ss.id = candidate_id
      and ss.user_id = (select auth.uid())
      and p.user_id = (select auth.uid())
      and s.user_id = (select auth.uid())
  );
$$;

CREATE FUNCTION public.ensure_active_semester(p_name text, p_setup_payload jsonb DEFAULT '{}'::jsonb) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  current_user_id uuid := (select auth.uid());
  existing_id uuid;
  new_id uuid;
begin
  if current_user_id is null then
    raise exception 'not authenticated';
  end if;

  -- Kunci sementara per user selama transaksi berjalan agar tidak balapan (race condition)
  perform pg_advisory_xact_lock(hashtext(current_user_id::text));

  select id into existing_id
  from public.semesters
  where user_id = current_user_id and is_active = true
  order by updated_at desc, created_at desc
  limit 1;

  if existing_id is not null then
    return existing_id;
  end if;

  insert into public.semesters (user_id, name, is_active, onboarding_step, setup_payload)
  values (current_user_id, trim(p_name), true, 0, coalesce(p_setup_payload, '{}'::jsonb))
  returning id into new_id;

  return new_id;
end;
$$;

CREATE FUNCTION public.start_new_semester(p_name text, p_setup_payload jsonb DEFAULT '{}'::jsonb) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  current_user_id uuid := (select auth.uid());
  previous_semester_id uuid;
  new_semester_id uuid;
  new_started_at timestamptz := now();
begin
  if current_user_id is null then
    raise exception 'not authenticated';
  end if;
  if nullif(trim(p_name), '') is null then
    raise exception 'semester name required';
  end if;

  select s.id into previous_semester_id
  from public.semesters s
  where s.user_id = current_user_id and s.is_active
  order by s.updated_at desc, s.id desc
  limit 1
  for update;

  if previous_semester_id is not null then
    update public.semesters
    set is_active = false, updated_at = now()
    where id = previous_semester_id and user_id = current_user_id;
  end if;

  insert into public.semesters (
    user_id, name, is_active, onboarding_step, setup_payload, started_at
  )
  values (
    current_user_id,
    trim(p_name),
    true,
    0,
    coalesce(p_setup_payload, '{}'::jsonb),
    new_started_at
  )
  returning id into new_semester_id;

  update public.semesters
  set setup_payload = coalesce(setup_payload, '{}'::jsonb) || jsonb_build_object(
    'semesterId', new_semester_id::text,
    'semesterStartedAt', new_started_at::text
  )
  where id = new_semester_id;

  return new_semester_id;
end;
$$;

CREATE FUNCTION public.replace_active_study_plan(p_semester_id uuid, p_plan jsonb, p_setup_payload jsonb, p_source_plan_id uuid DEFAULT NULL::uuid) RETURNS uuid
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
declare
  current_user_id uuid := (select auth.uid());
  semester_payload jsonb;
  semester_started_at timestamptz;
  semester_start_date date;
  new_plan_id uuid;
  v_source_plan_id uuid;
  invalid_course boolean;
begin
  if current_user_id is null then
    raise exception 'not authenticated';
  end if;
  if p_semester_id is null or p_plan is null or jsonb_typeof(p_plan) <> 'object' then
    raise exception 'plan payload required';
  end if;
  if p_setup_payload is null or jsonb_typeof(p_setup_payload) <> 'object' then
    raise exception 'setup payload required';
  end if;

  select s.started_at into semester_started_at
  from public.semesters s
  where s.id = p_semester_id
    and s.user_id = current_user_id
    and s.is_active
  for update;
  if not found then
    raise exception 'active semester not found';
  end if;

  semester_payload := p_setup_payload || jsonb_build_object(
    'semesterId', p_semester_id::text,
    'semesterStartedAt', semester_started_at::text
  );
  if coalesce(jsonb_typeof(semester_payload->'courses'), '') <> 'array' then
    raise exception 'courses payload required';
  end if;
  if nullif(semester_payload->>'timezone', '') is null or not exists (
    select 1 from pg_timezone_names where name = semester_payload->>'timezone'
  ) then
    raise exception 'valid setup timezone required';
  end if;
  semester_start_date := (semester_started_at at time zone (semester_payload->>'timezone'))::date;

  if (p_plan->'planningPeriod'->>'start')::date < semester_start_date then
    raise exception 'planning period starts before active semester';
  end if;

  select exists (
    select 1
    from jsonb_array_elements(p_plan->'sessions') as item(value)
    where nullif(item.value->>'courseId', '') is null or not exists (
      select 1
      from jsonb_array_elements(semester_payload->'courses') as course(value)
      where course.value->>'id' = item.value->>'courseId'
    )
  ) into invalid_course;
  if invalid_course then
    raise exception 'study session course does not belong to active semester';
  end if;

  v_source_plan_id := p_source_plan_id;

  insert into public.study_plans (
    user_id, semester_id, status, source_plan_id, adaptation_reason,
    change_summary, priority_snapshot, capacity_policy,
    weekly_capacity_minutes, planning_period_start, planning_period_end,
    generated_at, preview_acknowledged_at
  )
  values (
    current_user_id,
    p_semester_id,
    'archived',
    v_source_plan_id,
    nullif(p_plan->>'adaptationReason', ''),
    coalesce(p_plan->'changeSummary', '[]'::jsonb),
    p_plan->'prioritySnapshot',
    p_plan->'capacityPolicy',
    (p_plan->>'weeklyCapacityMinutes')::integer,
    (p_plan->'planningPeriod'->>'start')::date,
    (p_plan->'planningPeriod'->>'end')::date,
    (p_plan->>'generatedAt')::timestamptz,
    null
  )
  returning id into new_plan_id;

  insert into public.study_sessions (
    study_plan_id, user_id, semester_id, course_key,
    course_name, session_key, session_date, start_time, end_time,
    duration_minutes, status, priority_snapshot, study_method, study_goal,
    explanation, completed_at, source_session_id, change_reason
  )
  select
    new_plan_id,
    current_user_id,
    p_semester_id,
    item.value->>'courseId',
    item.value->>'courseName',
    item.value->>'sessionKey',
    (item.value->>'date')::date,
    (item.value->>'startTime')::time,
    (item.value->>'endTime')::time,
    (item.value->>'duration')::smallint,
    item.value->>'status',
    item.value->'prioritySnapshot',
    nullif(item.value->>'studyMethod', ''),
    nullif(item.value->>'studyGoal', ''),
    nullif(item.value->>'explanation', ''),
    nullif(item.value->>'completedAt', '')::timestamptz,
    nullif(item.value->>'sourceSessionId', '')::uuid,
    nullif(item.value->>'changeReason', '')
  from jsonb_array_elements(p_plan->'sessions') as item(value);

  update public.study_plans
  set status = 'archived', updated_at = now()
  where user_id = current_user_id
    and semester_id = p_semester_id
    and status = 'active';

  update public.study_plans
  set status = 'active', updated_at = now()
  where id = new_plan_id and user_id = current_user_id;

  semester_payload := semester_payload || jsonb_build_object(
    'planActive', true,
    'planningSnapshot', p_plan->'prioritySnapshot',
    'studyPlan', p_plan || jsonb_build_object('remoteId', new_plan_id::text)
  );

  update public.semesters
  set setup_payload = semester_payload,
      onboarding_step = coalesce(nullif(semester_payload->>'step', '')::smallint, onboarding_step),
      updated_at = now()
  where id = p_semester_id
    and user_id = current_user_id
    and is_active;

  return new_plan_id;
end;
$$;

CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
  tbl name;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        SELECT c.relname INTO tbl FROM pg_catalog.pg_class c WHERE c.oid = cmd.objid;
        EXECUTE format('alter table if exists %I.%I enable row level security', cmd.schema_name, tbl);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;

-- ============================================================================
-- 5. ROW LEVEL SECURITY & POLICIES
-- ============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.krs_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.planning_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weekly_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "pengguna dapat mengelola profil sendiri"
    ON public.profiles TO authenticated
    USING ((id = ( SELECT auth.uid() AS uid)))
    WITH CHECK ((id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "pengguna dapat mengelola semester sendiri"
    ON public.semesters TO authenticated
    USING ((user_id = ( SELECT auth.uid() AS uid)))
    WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "pengguna dapat mengelola dokumen KRS sendiri"
    ON public.krs_documents TO authenticated
    USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
       FROM public.semesters s
      WHERE ((s.id = krs_documents.semester_id) AND (s.user_id = ( SELECT auth.uid() AS uid)))))))
    WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
       FROM public.semesters s
      WHERE ((s.id = krs_documents.semester_id) AND (s.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "pengguna dapat mengelola rencana sendiri"
    ON public.study_plans TO authenticated
    USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
       FROM public.semesters s
      WHERE ((s.id = study_plans.semester_id) AND (s.user_id = ( SELECT auth.uid() AS uid))))) AND ((source_plan_id IS NULL) OR ( SELECT private.user_owns_study_plan(study_plans.source_plan_id) AS user_owns_study_plan))))
    WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
       FROM public.semesters s
      WHERE ((s.id = study_plans.semester_id) AND (s.user_id = ( SELECT auth.uid() AS uid))))) AND ((source_plan_id IS NULL) OR ( SELECT private.user_owns_study_plan(study_plans.source_plan_id) AS user_owns_study_plan))));

CREATE POLICY "pengguna dapat mengelola sesi sendiri"
    ON public.study_sessions TO authenticated
    USING (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.user_owns_study_plan(study_sessions.study_plan_id) AS user_owns_study_plan) AND ((source_session_id IS NULL) OR ( SELECT private.user_owns_study_session(study_sessions.source_session_id) AS user_owns_study_session))))
    WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND ( SELECT private.user_owns_study_plan(study_sessions.study_plan_id) AS user_owns_study_plan) AND ((source_session_id IS NULL) OR ( SELECT private.user_owns_study_session(study_sessions.source_session_id) AS user_owns_study_session))));

CREATE POLICY "pengguna dapat mengelola snapshot sendiri"
    ON public.planning_snapshots TO authenticated
    USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
       FROM public.semesters s
      WHERE ((s.id = planning_snapshots.semester_id) AND (s.user_id = ( SELECT auth.uid() AS uid)))))))
    WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
       FROM public.semesters s
      WHERE ((s.id = planning_snapshots.semester_id) AND (s.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "pengguna dapat mengelola evaluasi mingguan sendiri"
    ON public.weekly_evaluations TO authenticated
    USING (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
       FROM public.semesters s
      WHERE ((s.id = weekly_evaluations.semester_id) AND (s.user_id = ( SELECT auth.uid() AS uid)))))))
    WITH CHECK (((user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
       FROM public.semesters s
      WHERE ((s.id = weekly_evaluations.semester_id) AND (s.user_id = ( SELECT auth.uid() AS uid)))))));

CREATE POLICY "pengguna dapat mengelola langganan notifikasi sendiri"
    ON public.push_subscriptions TO authenticated
    USING ((user_id = ( SELECT auth.uid() AS uid)))
    WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));

CREATE POLICY "pengguna dapat melihat log notifikasi sendiri"
    ON public.notification_logs FOR SELECT TO authenticated
    USING ((user_id = ( SELECT auth.uid() AS uid)));
