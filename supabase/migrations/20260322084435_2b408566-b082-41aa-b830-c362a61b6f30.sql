-- Fix: set view to SECURITY INVOKER (safe default)
ALTER VIEW public.produtos_publicos SET (security_invoker = on);

-- Re-add a public policy on the produtos table so the view works for anon users
-- but only for the columns we want (RLS is row-level, not column-level, so we still need this)
CREATE POLICY "Public can view active produtos"
ON public.produtos
FOR SELECT
TO public
USING (ativo = true);