-- Public read access for storefront joins (produtos already has public SELECT)
CREATE POLICY "Public can view categorias"
  ON public.categorias FOR SELECT TO public
  USING (true);

CREATE POLICY "Public can view estoque"
  ON public.estoque FOR SELECT TO public
  USING (true);
