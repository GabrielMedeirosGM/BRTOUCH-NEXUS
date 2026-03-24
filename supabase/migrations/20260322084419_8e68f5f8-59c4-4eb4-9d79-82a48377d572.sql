-- Create a public-safe view for produtos (hides internal cost columns)
CREATE OR REPLACE VIEW public.produtos_publicos AS
SELECT id, empresa_id, categoria_id, nome, descricao, sku, preco, estado, imagem_url, ativo, destaque, created_at
FROM public.produtos
WHERE ativo = true;

-- Remove the public policy on produtos table
DROP POLICY IF EXISTS "Public can view active produtos" ON public.produtos;

-- Secure user_roles: ensure no authenticated user can insert/update/delete
-- (Already blocked by default with RLS enabled and no write policies, but let's be explicit)
CREATE POLICY "Only service role can manage user_roles"
ON public.user_roles
FOR ALL
TO authenticated
USING (false)
WITH CHECK (false);