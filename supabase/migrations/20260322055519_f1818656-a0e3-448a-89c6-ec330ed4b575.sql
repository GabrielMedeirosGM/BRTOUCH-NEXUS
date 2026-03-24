
-- Fix logs_acesso INSERT policy to be scoped to authenticated users with empresa
DROP POLICY "System can insert logs" ON public.logs_acesso;
CREATE POLICY "Authenticated users can insert logs" ON public.logs_acesso FOR INSERT TO authenticated
  WITH CHECK (usuario_id = auth.uid());
