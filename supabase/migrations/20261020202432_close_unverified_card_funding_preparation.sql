-- Card funding is disabled while the provider adapter is reviewed. Preserve existing attempts for reconciliation.
REVOKE EXECUTE ON FUNCTION public.paxi_prepare_card_funding(uuid,bigint,uuid) FROM PUBLIC,anon,authenticated;
REVOKE EXECUTE ON FUNCTION public.paxi_prepare_card_funding(uuid,bigint,uuid,text) FROM PUBLIC,anon,authenticated;
