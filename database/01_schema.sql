--
-- PostgreSQL database dump
--

\restrict LPi3E8Cg1WpqgVumPWXor1PeGmIW9UBvXNq9bozPAAmWpgf5pqaZUIBs6IAuhB4

-- Dumped from database version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA IF NOT EXISTS public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: collecteurtournee; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.collecteurtournee (
    collecteur_id uuid NOT NULL,
    tournee_id uuid NOT NULL
);


--
-- Name: disponibilites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.disponibilites (
    entreprise uuid NOT NULL,
    jour character varying(15),
    matin_debut time without time zone,
    matin_fin time without time zone,
    apresmidi_debut time without time zone,
    apresmidi_fin time without time zone,
    date_modification timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    current boolean DEFAULT false,
    CONSTRAINT disponibilites_jour_check CHECK (((jour)::text = ANY (ARRAY[('lundi'::character varying)::text, ('mardi'::character varying)::text, ('mercredi'::character varying)::text, ('jeudi'::character varying)::text, ('vendredi'::character varying)::text, ('samedi'::character varying)::text, ('dimanche'::character varying)::text])))
);


--
-- Name: entreprise; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.entreprise (
    entreprise uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    raison_sociale character varying(255),
    date_installation date,
    adresse_site character varying(255),
    contact_principal character varying(255),
    role_contact_principal character varying(50) DEFAULT 'Autre'::character varying,
    email_principal character varying(255),
    tel_principal character varying(35),
    contact_facturation character varying(255),
    tel_facturation character varying(35),
    email_facturation character varying(255),
    adresse_facturation character varying(255),
    info_facturation text,
    contact_site character varying(255),
    tel_contact_site character varying(35),
    info_generale text,
    adresse_lat double precision,
    adresse_lng double precision,
    signature boolean DEFAULT false,
    sur_planning boolean DEFAULT false,
    mandat_sepa_envoye boolean DEFAULT false,
    facture_mensuelle boolean DEFAULT false,
    mandat_sepa_signe_programme boolean DEFAULT false,
    nb_seaux_theorique_5l smallint DEFAULT '0'::smallint,
    nb_seaux_theorique_22l smallint DEFAULT '0'::smallint,
    nb_seaux_theorique_120l smallint DEFAULT '0'::smallint,
    chiffre_affaire_theorique numeric DEFAULT '0'::numeric,
    acces character varying(20),
    ville text,
    code_postal text,
    pays text,
    archived boolean DEFAULT false NOT NULL,
    archived_at timestamp with time zone,
    derniere_visite date,
    proxima_visite_programada date,
    point_gps character varying,
    nb_seaux_effectif_22l smallint DEFAULT '0'::smallint
);


--
-- Name: incident_entreprise; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.incident_entreprise (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    entreprise uuid NOT NULL,
    collecteur_id uuid NOT NULL,
    tournee_id uuid,
    type character varying(30) NOT NULL,
    commentaire text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    notify_status character varying(20),
    notify_created_at timestamp without time zone,
    notify_sent_at timestamp without time zone,
    notify_actor_id integer,
    notify_log_message text,
    notify_error text
);


--
-- Name: questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    question text NOT NULL,
    reponse1 text NOT NULL,
    reponse2 text,
    theme text
);


--
-- Name: tournee; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tournee (
    tournee_id uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    date date,
    tournee_index smallint,
    tournee_exceptionnelle boolean DEFAULT false,
    statut_tournee character varying(20),
    heure_debut_tournee timestamp without time zone,
    heure_fin_tournee timestamp without time zone,
    redistribution_validee boolean DEFAULT false,
    duree_estimee_minutes integer,
    distance_estimee_km numeric,
    nombre_arrets integer,
    commentaire text,
    tournee_exceptionnelle_raison text,
    vehicule_id integer
);


--
-- Name: tourneeentreprise; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tourneeentreprise (
    tournee_id uuid NOT NULL,
    entreprise uuid NOT NULL,
    tournee_entreprise_index smallint,
    date date,
    commentaire_gestionnaire text,
    commentaire_collecteur text,
    nb_seaux_effectif_5l smallint,
    nb_seaux_effectif_22l smallint,
    nb_seaux_effectif_120l smallint,
    seaux_trop_lourds boolean DEFAULT false,
    is_entreprise_ouverte boolean DEFAULT true,
    statut_tournee_entreprise character varying(20),
    heure_debut_tournee_entreprise timestamp without time zone,
    heure_fin_tournee_entreprise timestamp without time zone,
    incident_archived boolean DEFAULT false,
    incident_archived_at timestamp with time zone,
    collecteur_id uuid NOT NULL,
    en_attente boolean DEFAULT false NOT NULL,
    motif_attente text,
    index_avant_redistribution smallint,
    tournee_id_origine uuid,
    cas_recurrent character varying
);


--
-- Name: tournees_validees; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tournees_validees (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    created_at timestamp with time zone DEFAULT timezone('utc'::text, now()),
    jour_semaine text NOT NULL,
    vehicule_id integer NOT NULL,
    ordre_visite integer NOT NULL,
    entreprise_id uuid,
    heure_arrivee_prevue text,
    nb_seaux_prevus integer,
    active boolean DEFAULT true
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    START WITH 15
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id integer DEFAULT nextval('public.users_id_seq'::regclass) NOT NULL,
    name character varying(255) NOT NULL,
    email character varying(255) NOT NULL,
    password_hash character varying(255) NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    role character varying(50),
    collecteur_id uuid DEFAULT gen_random_uuid()
);


--
-- Name: vehicule_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vehicule_id_seq
    START WITH 5
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vehicule; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vehicule (
    id integer DEFAULT nextval('public.vehicule_id_seq'::regclass) NOT NULL,
    nom character varying NOT NULL,
    capacite integer NOT NULL,
    activo boolean DEFAULT true
);


--
-- Name: collecteurtournee collecteurtournee_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collecteurtournee
    ADD CONSTRAINT collecteurtournee_pkey PRIMARY KEY (collecteur_id, tournee_id);


--
-- Name: entreprise entreprise_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.entreprise
    ADD CONSTRAINT entreprise_pkey PRIMARY KEY (entreprise);


--
-- Name: incident_entreprise incident_entreprise_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_entreprise
    ADD CONSTRAINT incident_entreprise_pkey PRIMARY KEY (id);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: tournee tournee_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tournee
    ADD CONSTRAINT tournee_pkey PRIMARY KEY (tournee_id);


--
-- Name: tourneeentreprise tourneeentreprise_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tourneeentreprise
    ADD CONSTRAINT tourneeentreprise_pkey PRIMARY KEY (tournee_id, entreprise);


--
-- Name: tournees_validees tournees_validees_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tournees_validees
    ADD CONSTRAINT tournees_validees_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: vehicule vehicule_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vehicule
    ADD CONSTRAINT vehicule_pkey PRIMARY KEY (id);


--
-- Name: idx_tourneeentreprise_collecteur_id; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tourneeentreprise_collecteur_id ON public.tourneeentreprise USING btree (collecteur_id);


--
-- Name: users_collecteur_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_collecteur_id_key ON public.users USING btree (collecteur_id);


--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- Name: collecteurtournee collecteurtournee_collecteur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collecteurtournee
    ADD CONSTRAINT collecteurtournee_collecteur_id_fkey FOREIGN KEY (collecteur_id) REFERENCES public.users(collecteur_id) ON DELETE CASCADE;


--
-- Name: collecteurtournee collecteurtournee_tournee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.collecteurtournee
    ADD CONSTRAINT collecteurtournee_tournee_id_fkey FOREIGN KEY (tournee_id) REFERENCES public.tournee(tournee_id) ON DELETE CASCADE;


--
-- Name: disponibilites disponibilites_entreprise_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.disponibilites
    ADD CONSTRAINT disponibilites_entreprise_fkey FOREIGN KEY (entreprise) REFERENCES public.entreprise(entreprise) ON DELETE CASCADE;


--
-- Name: incident_entreprise incident_entreprise_collecteur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_entreprise
    ADD CONSTRAINT incident_entreprise_collecteur_id_fkey FOREIGN KEY (collecteur_id) REFERENCES public.users(collecteur_id) ON DELETE CASCADE;


--
-- Name: incident_entreprise incident_entreprise_entreprise_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_entreprise
    ADD CONSTRAINT incident_entreprise_entreprise_fkey FOREIGN KEY (entreprise) REFERENCES public.entreprise(entreprise) ON DELETE CASCADE;


--
-- Name: incident_entreprise incident_entreprise_tournee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incident_entreprise
    ADD CONSTRAINT incident_entreprise_tournee_id_fkey FOREIGN KEY (tournee_id) REFERENCES public.tournee(tournee_id) ON DELETE SET NULL;


--
-- Name: tournee tournee_vehicule_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tournee
    ADD CONSTRAINT tournee_vehicule_id_fkey FOREIGN KEY (vehicule_id) REFERENCES public.vehicule(id);


--
-- Name: tourneeentreprise tourneeentreprise_collecteur_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tourneeentreprise
    ADD CONSTRAINT tourneeentreprise_collecteur_id_fkey FOREIGN KEY (collecteur_id) REFERENCES public.users(collecteur_id) ON DELETE CASCADE;


--
-- Name: tourneeentreprise tourneeentreprise_entreprise_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tourneeentreprise
    ADD CONSTRAINT tourneeentreprise_entreprise_fkey FOREIGN KEY (entreprise) REFERENCES public.entreprise(entreprise) ON DELETE CASCADE;


--
-- Name: tourneeentreprise tourneeentreprise_tournee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tourneeentreprise
    ADD CONSTRAINT tourneeentreprise_tournee_id_fkey FOREIGN KEY (tournee_id) REFERENCES public.tournee(tournee_id) ON DELETE CASCADE;


--
-- Name: tournees_validees tournees_validees_entreprise_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tournees_validees
    ADD CONSTRAINT tournees_validees_entreprise_id_fkey FOREIGN KEY (entreprise_id) REFERENCES public.entreprise(entreprise);


--
-- PostgreSQL database dump complete
--

\unrestrict LPi3E8Cg1WpqgVumPWXor1PeGmIW9UBvXNq9bozPAAmWpgf5pqaZUIBs6IAuhB4

