import React from 'react';
import OfferRouteClient from '@/components/OfferRouteClient';

export default async function OfferDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <OfferRouteClient initialView="offer-detail" initialOfferId={decodeURIComponent(id)} />;
}
