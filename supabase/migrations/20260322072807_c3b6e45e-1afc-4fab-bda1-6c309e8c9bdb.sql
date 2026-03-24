ALTER TABLE public.empresas ALTER COLUMN taxa_comissao SET DEFAULT 5.00;
UPDATE public.empresas SET taxa_comissao = 5.00 WHERE taxa_comissao = 15.00;