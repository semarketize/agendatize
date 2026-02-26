
-- Enums
CREATE TYPE public.app_role AS ENUM ('admin', 'user');
CREATE TYPE public.status_agendamento AS ENUM ('agendado', 'confirmado', 'realizado', 'cancelado');
CREATE TYPE public.tipo_desconto AS ENUM ('percentual', 'fixo');
CREATE TYPE public.tipo_pagamento AS ENUM ('fixo', 'percentual');
CREATE TYPE public.tipo_bloqueio AS ENUM ('pausa', 'compromisso', 'indisponivel', 'manutencao');

-- User roles table (security best practice)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'user',
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function for role checks
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- RLS on user_roles
CREATE POLICY "Users can view own roles" ON public.user_roles
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Admins can manage all roles" ON public.user_roles
  FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  telefone TEXT,
  nome_negocio TEXT,
  descricao_negocio TEXT,
  logo_url TEXT,
  cor_primaria TEXT DEFAULT '#3b82f6',
  endereco TEXT,
  whatsapp TEXT,
  instagram TEXT,
  facebook TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Servicos table
CREATE TABLE public.servicos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  descricao TEXT,
  imagem_url TEXT,
  imagens_adicionais TEXT[] DEFAULT '{}',
  duracao INTEGER NOT NULL DEFAULT 30,
  preco NUMERIC(10,2) NOT NULL DEFAULT 0,
  cor TEXT DEFAULT '#3b82f6',
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.servicos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own servicos" ON public.servicos
  FOR SELECT USING (auth.uid() = prestador_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can insert own servicos" ON public.servicos
  FOR INSERT WITH CHECK (auth.uid() = prestador_id);
CREATE POLICY "Users can update own servicos" ON public.servicos
  FOR UPDATE USING (auth.uid() = prestador_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can delete own servicos" ON public.servicos
  FOR DELETE USING (auth.uid() = prestador_id OR public.has_role(auth.uid(), 'admin'));

-- Profissionais table
CREATE TABLE public.profissionais (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  email TEXT,
  telefone TEXT,
  descricao TEXT,
  foto_perfil_url TEXT,
  ativo BOOLEAN DEFAULT true,
  tipo_pagamento tipo_pagamento DEFAULT 'percentual',
  valor_fixo NUMERIC(10,2),
  percentual_comissao NUMERIC(5,2),
  servicos_ids UUID[] DEFAULT '{}',
  cor TEXT DEFAULT '#10b981',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profissionais ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own profissionais" ON public.profissionais
  FOR SELECT USING (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can insert own profissionais" ON public.profissionais
  FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Users can update own profissionais" ON public.profissionais
  FOR UPDATE USING (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users can delete own profissionais" ON public.profissionais
  FOR DELETE USING (auth.uid() = owner_id OR public.has_role(auth.uid(), 'admin'));

-- Configuracao Horario
CREATE TABLE public.configuracao_horario (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profissional_id UUID REFERENCES public.profissionais(id) ON DELETE CASCADE,
  dia_semana INTEGER NOT NULL CHECK (dia_semana >= 0 AND dia_semana <= 6),
  horario_inicio TEXT NOT NULL,
  horario_fim TEXT NOT NULL,
  intervalo_inicio TEXT,
  intervalo_fim TEXT,
  tempo_buffer INTEGER DEFAULT 15,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.configuracao_horario ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own horarios" ON public.configuracao_horario
  FOR ALL USING (auth.uid() = prestador_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Public can read horarios for booking" ON public.configuracao_horario
  FOR SELECT USING (true);

-- Bloqueio Horario
CREATE TABLE public.bloqueio_horario (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profissional_id UUID REFERENCES public.profissionais(id) ON DELETE CASCADE,
  data_inicio TIMESTAMPTZ NOT NULL,
  data_fim TIMESTAMPTZ NOT NULL,
  motivo TEXT NOT NULL,
  tipo tipo_bloqueio DEFAULT 'compromisso',
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.bloqueio_horario ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own bloqueios" ON public.bloqueio_horario
  FOR ALL USING (auth.uid() = prestador_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Public can read bloqueios for booking" ON public.bloqueio_horario
  FOR SELECT USING (true);

-- Agendamentos
CREATE TABLE public.agendamentos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  servico_id UUID NOT NULL REFERENCES public.servicos(id) ON DELETE CASCADE,
  prestador_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  profissional_id UUID REFERENCES public.profissionais(id) ON DELETE SET NULL,
  cliente_nome TEXT NOT NULL,
  cliente_email TEXT,
  cliente_telefone TEXT NOT NULL,
  data_hora TIMESTAMPTZ NOT NULL,
  data_fim TIMESTAMPTZ NOT NULL,
  status status_agendamento DEFAULT 'agendado',
  observacoes TEXT,
  valor_pago NUMERIC(10,2),
  cupom_aplicado TEXT,
  valor_desconto NUMERIC(10,2) DEFAULT 0,
  valor_final NUMERIC(10,2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.agendamentos ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own agendamentos" ON public.agendamentos
  FOR ALL USING (auth.uid() = prestador_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Public can insert agendamentos" ON public.agendamentos
  FOR INSERT WITH CHECK (true);
CREATE POLICY "Public can read agendamentos for slot check" ON public.agendamentos
  FOR SELECT USING (true);

-- Cupons
CREATE TABLE public.cupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  codigo TEXT NOT NULL,
  tipo_desconto tipo_desconto NOT NULL,
  valor_desconto NUMERIC(10,2) NOT NULL,
  data_validade TIMESTAMPTZ,
  usos_maximos INTEGER DEFAULT 0,
  usos_atuais INTEGER DEFAULT 0,
  ativo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.cupons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own cupons" ON public.cupons
  FOR ALL USING (auth.uid() = prestador_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Public can read active cupons" ON public.cupons
  FOR SELECT USING (ativo = true);

-- Loja Publica
CREATE TABLE public.loja_publica (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prestador_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  prestador_info JSONB,
  servicos JSONB DEFAULT '[]',
  profissionais JSONB DEFAULT '[]',
  configuracoes_horario_json TEXT,
  bloqueios_horario JSONB DEFAULT '[]',
  agendamentos JSONB DEFAULT '[]',
  ativa BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.loja_publica ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read loja publica" ON public.loja_publica
  FOR SELECT USING (true);
CREATE POLICY "Users can manage own loja" ON public.loja_publica
  FOR ALL USING (auth.uid() = prestador_id);

-- Trigger to auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), NEW.email);
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'user');
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Updated_at trigger function
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_servicos_updated_at BEFORE UPDATE ON public.servicos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_profissionais_updated_at BEFORE UPDATE ON public.profissionais FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_agendamentos_updated_at BEFORE UPDATE ON public.agendamentos FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_loja_publica_updated_at BEFORE UPDATE ON public.loja_publica FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('logos', 'logos', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('servicos', 'servicos', true);
INSERT INTO storage.buckets (id, name, public) VALUES ('profissionais', 'profissionais', true);

-- Storage policies
CREATE POLICY "Public can view logos" ON storage.objects FOR SELECT USING (bucket_id = 'logos');
CREATE POLICY "Auth users can upload logos" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'logos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Auth users can update logos" ON storage.objects FOR UPDATE USING (bucket_id = 'logos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Auth users can delete logos" ON storage.objects FOR DELETE USING (bucket_id = 'logos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Public can view servicos images" ON storage.objects FOR SELECT USING (bucket_id = 'servicos');
CREATE POLICY "Auth users can upload servicos images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'servicos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Auth users can update servicos images" ON storage.objects FOR UPDATE USING (bucket_id = 'servicos' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Auth users can delete servicos images" ON storage.objects FOR DELETE USING (bucket_id = 'servicos' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Public can view profissionais images" ON storage.objects FOR SELECT USING (bucket_id = 'profissionais');
CREATE POLICY "Auth users can upload profissionais images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'profissionais' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Auth users can update profissionais images" ON storage.objects FOR UPDATE USING (bucket_id = 'profissionais' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Auth users can delete profissionais images" ON storage.objects FOR DELETE USING (bucket_id = 'profissionais' AND auth.uid()::text = (storage.foldername(name))[1]);
