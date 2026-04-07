
-- Function to generate a URL-friendly slug from text
CREATE OR REPLACE FUNCTION public.generate_slug(input_text text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  result text;
BEGIN
  IF input_text IS NULL OR input_text = '' THEN
    RETURN NULL;
  END IF;
  
  result := lower(input_text);
  -- Remove accents via unaccent-like normalization
  result := translate(result,
    'àáâãäåèéêëìíîïòóôõöùúûüýñç',
    'aaaaaaeeeeiiiioooooouuuuync');
  -- Remove anything not alphanumeric, space, or hyphen
  result := regexp_replace(result, '[^a-z0-9\s-]', '', 'g');
  -- Replace spaces with hyphens
  result := regexp_replace(result, '\s+', '-', 'g');
  -- Collapse multiple hyphens
  result := regexp_replace(result, '-+', '-', 'g');
  -- Trim hyphens from edges
  result := trim(both '-' from result);
  
  RETURN result;
END;
$$;

-- Add slug column
ALTER TABLE public.loja_publica ADD COLUMN slug text;
CREATE UNIQUE INDEX idx_loja_publica_slug ON public.loja_publica (slug) WHERE slug IS NOT NULL;

-- Populate existing slugs
DO $$
DECLARE
  r RECORD;
  base_slug text;
  final_slug text;
  counter integer;
BEGIN
  FOR r IN SELECT id, prestador_info->>'nome_negocio' as nome, prestador_info->>'full_name' as full_name FROM loja_publica WHERE slug IS NULL
  LOOP
    base_slug := generate_slug(COALESCE(r.nome, r.full_name));
    IF base_slug IS NULL OR base_slug = '' THEN
      base_slug := 'loja-' || left(r.id::text, 8);
    END IF;
    
    final_slug := base_slug;
    counter := 2;
    WHILE EXISTS (SELECT 1 FROM loja_publica WHERE slug = final_slug AND id != r.id) LOOP
      final_slug := base_slug || '-' || counter;
      counter := counter + 1;
    END LOOP;
    
    UPDATE loja_publica SET slug = final_slug WHERE id = r.id;
  END LOOP;
END;
$$;
