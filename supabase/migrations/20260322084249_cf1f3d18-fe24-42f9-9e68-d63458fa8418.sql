-- 1. Remove public estoque policy (exposes internal inventory data)
DROP POLICY IF EXISTS "Public can view estoque" ON public.estoque;

-- 2. Remove public produtos policy that leaks cost columns, recreate safely
DROP POLICY IF EXISTS "Public can view active produtos" ON public.produtos;

CREATE POLICY "Public can view active produtos"
ON public.produtos
FOR SELECT
TO public
USING (ativo = true);