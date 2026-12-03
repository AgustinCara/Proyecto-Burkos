-- Generado por "npm run carta" el 2026-12-03T17:10:28.917Z. No lo edites a mano: cambiá la carpeta /carta y volvé a generarlo.
-- Correr DESPUÉS de schema.sql (Supabase → SQL Editor → New query → Run).
-- La carta solo se carga si todavía no hay categorías. Para REEMPLAZAR una carta ya cargada,
-- quitá los dos guiones de la línea siguiente (borra categorías y productos, no los pedidos):
-- delete from public.categories;

update public.settings set
  name = 'Burko''s',
  tagline = 'Smash burgers de primera',
  whatsapp = '5491123006327',
  address = 'Carlos Pellegrini 876, Burzaco',
  instagram = 'burkos.arg',
  logo_url = null,
  timezone = 'America/Argentina/Buenos_Aires',
  schedule = '[{"open":true,"from":"17:00","to":"23:00"},{"open":true,"from":"10:00","to":"23:00"},{"open":true,"from":"10:00","to":"23:00"},{"open":true,"from":"10:00","to":"23:00"},{"open":true,"from":"10:00","to":"23:00"},{"open":true,"from":"10:00","to":"23:00"},{"open":true,"from":"17:00","to":"23:00"}]'::jsonb,
  delivery_enabled = true,
  pickup_enabled = true,
  delivery_fee = null,
  min_order = 0,
  pay_cash = true,
  pay_transfer = true,
  pay_mercadopago = true,
  transfer_alias = '',
  updated_at = now()
where id = 1;

do $seed$
begin
  if exists (select 1 from public.categories) then
    raise notice 'Ya hay una carta cargada: no se cargó nada. Ver comentario al principio del archivo.';
    return;
  end if;

  insert into public.categories (id, name, description, position) values ('56d04f8e-c14b-48b3-8263-4378c184f0e0', 'Burgers', '', 1);
  insert into public.products (id, category_id, name, description, image_url, position) values ('70a6a42a-2158-4261-a43d-2aac7e9a8f3e', '56d04f8e-c14b-48b3-8263-4378c184f0e0', 'Clásica', 'Medallón smash, cheddar, cebolla y salsa de la casa.', null, 1);
  insert into public.product_variants (id, product_id, name, price, position) values ('c8532365-aa0f-4dd3-9d8f-188ac42b17b2', '70a6a42a-2158-4261-a43d-2aac7e9a8f3e', 'Simple', 9000, 1);
  insert into public.product_variants (id, product_id, name, price, position) values ('9c1ba590-77a0-4c21-a28c-a88ff42519ac', '70a6a42a-2158-4261-a43d-2aac7e9a8f3e', 'Doble', 12000, 2);
  insert into public.product_variants (id, product_id, name, price, position) values ('4d51d5f9-de3b-4141-9473-6e01beb7fef7', '70a6a42a-2158-4261-a43d-2aac7e9a8f3e', 'Triple', 15000, 3);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('465981ba-7bb8-4d9c-b76d-addc57494dd9', '70a6a42a-2158-4261-a43d-2aac7e9a8f3e', 'Extras', 0, 4, 1);
  insert into public.options (id, group_id, name, price, position) values ('dcbed1c6-3e5e-4e25-8a7a-4ff95eedd73e', '465981ba-7bb8-4d9c-b76d-addc57494dd9', 'Medallón extra', 2500, 1);
  insert into public.options (id, group_id, name, price, position) values ('2842aec2-e3ce-47b0-83fa-2ed82bc5ac20', '465981ba-7bb8-4d9c-b76d-addc57494dd9', 'Cheddar extra', 1000, 2);
  insert into public.options (id, group_id, name, price, position) values ('45314420-471d-401c-a3d0-fbf6aa9501c8', '465981ba-7bb8-4d9c-b76d-addc57494dd9', 'Bacon', 1500, 3);
  insert into public.options (id, group_id, name, price, position) values ('a0526a26-b215-42c9-bdf9-1a94f42b0916', '465981ba-7bb8-4d9c-b76d-addc57494dd9', 'Huevo', 1000, 4);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('9146d4a9-2c5b-4568-abef-7914ba707bcf', '70a6a42a-2158-4261-a43d-2aac7e9a8f3e', '¿La hacés combo?', 0, 1, 2);
  insert into public.options (id, group_id, name, price, position) values ('fa8c4c59-9a5e-4061-b949-e560e58bf005', '9146d4a9-2c5b-4568-abef-7914ba707bcf', 'Con papas chicas y gaseosa', 5500, 1);
  insert into public.products (id, category_id, name, description, image_url, position) values ('37f95ddf-6c74-42ce-9e6f-368b1f58c077', '56d04f8e-c14b-48b3-8263-4378c184f0e0', 'Cheese bacon', 'Medallón smash, doble cheddar y bacon crocante.', null, 2);
  insert into public.product_variants (id, product_id, name, price, position) values ('1af5cc70-09bb-4a00-b677-c7c65fcf1f56', '37f95ddf-6c74-42ce-9e6f-368b1f58c077', 'Simple', 10500, 1);
  insert into public.product_variants (id, product_id, name, price, position) values ('c7529da0-0b8f-45f3-9e4e-23b880b9e888', '37f95ddf-6c74-42ce-9e6f-368b1f58c077', 'Doble', 13500, 2);
  insert into public.product_variants (id, product_id, name, price, position) values ('94b25d61-d541-4d11-8f9f-f3a8dd561a0e', '37f95ddf-6c74-42ce-9e6f-368b1f58c077', 'Triple', 16500, 3);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('f0bb6bd8-bcec-474e-a054-d08985b6a3cb', '37f95ddf-6c74-42ce-9e6f-368b1f58c077', 'Extras', 0, 4, 1);
  insert into public.options (id, group_id, name, price, position) values ('d132b712-38d1-41fa-a5c5-e43c9b5b0223', 'f0bb6bd8-bcec-474e-a054-d08985b6a3cb', 'Medallón extra', 2500, 1);
  insert into public.options (id, group_id, name, price, position) values ('0906d3d0-f8bc-4e8d-afd7-ea6b47061fab', 'f0bb6bd8-bcec-474e-a054-d08985b6a3cb', 'Cheddar extra', 1000, 2);
  insert into public.options (id, group_id, name, price, position) values ('bc9135b7-8102-418d-8d97-06822d453e7a', 'f0bb6bd8-bcec-474e-a054-d08985b6a3cb', 'Bacon', 1500, 3);
  insert into public.options (id, group_id, name, price, position) values ('08852537-97ed-4a9f-8e64-a577035534f8', 'f0bb6bd8-bcec-474e-a054-d08985b6a3cb', 'Huevo', 1000, 4);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('575ca313-e407-4b5b-a224-253a6575b31c', '37f95ddf-6c74-42ce-9e6f-368b1f58c077', '¿La hacés combo?', 0, 1, 2);
  insert into public.options (id, group_id, name, price, position) values ('483c3b7c-690a-4998-8c51-55b5a14c35bd', '575ca313-e407-4b5b-a224-253a6575b31c', 'Con papas chicas y gaseosa', 5500, 1);
  insert into public.products (id, category_id, name, description, image_url, position) values ('b7b902dd-b16e-4e22-b3d3-c37077ee94b7', '56d04f8e-c14b-48b3-8263-4378c184f0e0', 'Oklahoma', 'Medallón smash con cebolla planchada, cheddar y pepinos.', null, 3);
  insert into public.product_variants (id, product_id, name, price, position) values ('947cb987-2a70-43ba-b445-ee10fb221f15', 'b7b902dd-b16e-4e22-b3d3-c37077ee94b7', 'Simple', 10000, 1);
  insert into public.product_variants (id, product_id, name, price, position) values ('67030f26-1e9e-46b4-9ae8-d670da0b7236', 'b7b902dd-b16e-4e22-b3d3-c37077ee94b7', 'Doble', 13000, 2);
  insert into public.product_variants (id, product_id, name, price, position) values ('2a73742b-a93d-4e5e-bd78-f06d261fe7b6', 'b7b902dd-b16e-4e22-b3d3-c37077ee94b7', 'Triple', 16000, 3);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('c8a7ea9c-3971-4aaa-b153-f0fbe731560b', 'b7b902dd-b16e-4e22-b3d3-c37077ee94b7', 'Extras', 0, 4, 1);
  insert into public.options (id, group_id, name, price, position) values ('7c89d6b4-7889-4e5b-851d-7b5afab8223b', 'c8a7ea9c-3971-4aaa-b153-f0fbe731560b', 'Medallón extra', 2500, 1);
  insert into public.options (id, group_id, name, price, position) values ('a4834741-d919-46c8-a856-434bb659db31', 'c8a7ea9c-3971-4aaa-b153-f0fbe731560b', 'Cheddar extra', 1000, 2);
  insert into public.options (id, group_id, name, price, position) values ('f0f43337-9944-4257-a501-9fbed47501b1', 'c8a7ea9c-3971-4aaa-b153-f0fbe731560b', 'Bacon', 1500, 3);
  insert into public.options (id, group_id, name, price, position) values ('6dc0d979-ced3-4b8b-9c1e-d770397533f2', 'c8a7ea9c-3971-4aaa-b153-f0fbe731560b', 'Huevo', 1000, 4);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('a29c2f45-f4ac-4b21-ac2d-e80e48c0e181', 'b7b902dd-b16e-4e22-b3d3-c37077ee94b7', '¿La hacés combo?', 0, 1, 2);
  insert into public.options (id, group_id, name, price, position) values ('a1e33c8d-1049-4d6c-9777-3c96f007f006', 'a29c2f45-f4ac-4b21-ac2d-e80e48c0e181', 'Con papas chicas y gaseosa', 5500, 1);
  insert into public.products (id, category_id, name, description, image_url, position) values ('137a39ba-6f4c-4641-aa2f-096edba06847', '56d04f8e-c14b-48b3-8263-4378c184f0e0', 'Crispy', 'Medallón smash, cheddar, cebolla crispy y salsa barbacoa.', null, 4);
  insert into public.product_variants (id, product_id, name, price, position) values ('ef2719e4-381c-4c5c-9c7a-bc2fd565cc3a', '137a39ba-6f4c-4641-aa2f-096edba06847', 'Simple', 10500, 1);
  insert into public.product_variants (id, product_id, name, price, position) values ('678c5ccd-c40a-4c9a-a76d-30e75379fffb', '137a39ba-6f4c-4641-aa2f-096edba06847', 'Doble', 13500, 2);
  insert into public.product_variants (id, product_id, name, price, position) values ('4dd03395-13b8-46e6-811d-5827e4ad5485', '137a39ba-6f4c-4641-aa2f-096edba06847', 'Triple', 16500, 3);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('7094c944-7c8d-472a-aa28-9167e68ade76', '137a39ba-6f4c-4641-aa2f-096edba06847', 'Extras', 0, 4, 1);
  insert into public.options (id, group_id, name, price, position) values ('99b3a7d9-dba7-4fce-a122-79121b9132cc', '7094c944-7c8d-472a-aa28-9167e68ade76', 'Medallón extra', 2500, 1);
  insert into public.options (id, group_id, name, price, position) values ('9f2a7c2e-80db-47b1-880d-fc517bd8b44c', '7094c944-7c8d-472a-aa28-9167e68ade76', 'Cheddar extra', 1000, 2);
  insert into public.options (id, group_id, name, price, position) values ('de214813-c936-47ec-a7ff-a80c24055f92', '7094c944-7c8d-472a-aa28-9167e68ade76', 'Bacon', 1500, 3);
  insert into public.options (id, group_id, name, price, position) values ('d9362d2f-c291-4fda-93d9-b40b66c7f727', '7094c944-7c8d-472a-aa28-9167e68ade76', 'Huevo', 1000, 4);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('4d46b629-3ada-4d7e-bd29-daf735c87854', '137a39ba-6f4c-4641-aa2f-096edba06847', '¿La hacés combo?', 0, 1, 2);
  insert into public.options (id, group_id, name, price, position) values ('667eaa72-ae1a-4184-9ecd-87075430d92a', '4d46b629-3ada-4d7e-bd29-daf735c87854', 'Con papas chicas y gaseosa', 5500, 1);

  insert into public.categories (id, name, description, position) values ('0a47b394-cccc-492b-99a2-7063d6d0121a', 'Papas', '', 2);
  insert into public.products (id, category_id, name, description, image_url, position) values ('4e7354fa-f9a8-4e64-b42d-80dcc66eb95a', '0a47b394-cccc-492b-99a2-7063d6d0121a', 'Papas fritas', 'Corte rústico con sal.', null, 1);
  insert into public.product_variants (id, product_id, name, price, position) values ('9b1e2b12-311a-4a71-b4b7-1355dab96ba6', '4e7354fa-f9a8-4e64-b42d-80dcc66eb95a', 'Chicas', 4500, 1);
  insert into public.product_variants (id, product_id, name, price, position) values ('feb68dc7-bc52-4cdc-826c-60bf96f5323c', '4e7354fa-f9a8-4e64-b42d-80dcc66eb95a', 'Grandes', 6500, 2);
  insert into public.products (id, category_id, name, description, image_url, position) values ('1048b1fd-c8f0-4401-8825-0f5e901c492e', '0a47b394-cccc-492b-99a2-7063d6d0121a', 'Papas cheddar y bacon', 'Papas grandes con cheddar fundido y bacon.', null, 2);
  insert into public.product_variants (id, product_id, name, price, position) values ('5ca15e52-4172-4b9e-a28c-8d461baacf3a', '1048b1fd-c8f0-4401-8825-0f5e901c492e', '', 8500, 1);

  insert into public.categories (id, name, description, position) values ('0da01a83-ac69-4956-aa52-46cc8101f55e', 'Bebidas', '', 3);
  insert into public.products (id, category_id, name, description, image_url, position) values ('d58dcba9-4cbf-4d25-beb1-954a383764a0', '0da01a83-ac69-4956-aa52-46cc8101f55e', 'Gaseosa 500 ml', '', null, 1);
  insert into public.product_variants (id, product_id, name, price, position) values ('28b3388a-8489-4938-a5d8-b9d6f758d674', 'd58dcba9-4cbf-4d25-beb1-954a383764a0', '', 2500, 1);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('c906664a-6d56-4b17-84c0-7752a3e282b8', 'd58dcba9-4cbf-4d25-beb1-954a383764a0', 'Gusto', 1, 1, 1);
  insert into public.options (id, group_id, name, price, position) values ('5431194e-e905-406f-87fd-568274fcddea', 'c906664a-6d56-4b17-84c0-7752a3e282b8', 'Cola', 0, 1);
  insert into public.options (id, group_id, name, price, position) values ('4f0f8ba2-2507-4b28-a6af-2f762ae06f58', 'c906664a-6d56-4b17-84c0-7752a3e282b8', 'Lima-limón', 0, 2);
  insert into public.options (id, group_id, name, price, position) values ('83b3456f-b797-4697-a473-aa6a6cf14dfe', 'c906664a-6d56-4b17-84c0-7752a3e282b8', 'Naranja', 0, 3);
  insert into public.products (id, category_id, name, description, image_url, position) values ('25dd9a86-9497-440a-812f-867728c36586', '0da01a83-ac69-4956-aa52-46cc8101f55e', 'Agua 500 ml', '', null, 2);
  insert into public.product_variants (id, product_id, name, price, position) values ('772570d8-90e5-4ef9-b3d1-ce41b501fae4', '25dd9a86-9497-440a-812f-867728c36586', '', 2000, 1);
  insert into public.option_groups (id, product_id, name, min_select, max_select, position) values ('2f76aab9-a5b7-4f98-ba64-92ca8baed1f6', '25dd9a86-9497-440a-812f-867728c36586', 'Tipo', 1, 1, 1);
  insert into public.options (id, group_id, name, price, position) values ('930c7611-45cb-4f8f-9752-d55f1976ab0a', '2f76aab9-a5b7-4f98-ba64-92ca8baed1f6', 'Sin gas', 0, 1);
  insert into public.options (id, group_id, name, price, position) values ('d5ef2110-207a-4c60-b000-7ee65aff5c1d', '2f76aab9-a5b7-4f98-ba64-92ca8baed1f6', 'Con gas', 0, 2);
end $seed$;
