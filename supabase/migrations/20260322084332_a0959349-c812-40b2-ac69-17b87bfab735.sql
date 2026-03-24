-- Update handle_new_user to also insert default role into user_roles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_tipo tipo_usuario;
BEGIN
  v_tipo := COALESCE(
    (NEW.raw_user_meta_data->>'tipo_usuario')::tipo_usuario,
    'cliente'::tipo_usuario
  );

  INSERT INTO public.profiles (user_id, nome, email, tipo_usuario)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    v_tipo
  );

  -- Also insert into user_roles so RLS has_role() checks work
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, v_tipo::text::app_role);

  RETURN NEW;
END;
$function$;