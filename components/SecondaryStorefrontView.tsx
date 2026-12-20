'use client';

import React from 'react';
import { AppView } from '@/lib/store';
import OffersView from '@/components/OffersView';
import OfferDetailView from '@/components/OfferDetailView';
import ShopCatalog from '@/components/ShopCatalog';
import ProductDetailView from '@/components/ProductDetailView';
import CustomDesignView from '@/components/CustomDesignView';
import B2BView from '@/components/B2BView';
import OurStoryView from '@/components/OurStoryView';
import EventsView from '@/components/EventsView';
import ProjectsView from '@/components/ProjectsView';
import CheckoutView from '@/components/CheckoutView';
import OrderConfirmationView from '@/components/OrderConfirmationView';
import AccountView from '@/components/AccountView';
import AdminDashboard from '@/components/AdminDashboard';
import {
  ShippingView,
  ReturnsView,
  FaqView,
  ContactView,
  PrivacyView,
  TermsView,
} from '@/components/ContentPages';

interface SecondaryStorefrontViewProps {
  activeView: AppView;
  fallbackOfferId?: string | null;
}

/**
 * Shared view renderer for all non-home storefront routes (`shop`, `offers`, `offer-detail`, `product`, etc.).
 */
export default function SecondaryStorefrontView({
  activeView,
  fallbackOfferId,
}: SecondaryStorefrontViewProps) {
  switch (activeView) {
    case 'shop':
      return <ShopCatalog />;
    case 'offers':
      return <OffersView />;
    case 'offer-detail':
      return <OfferDetailView offerId={fallbackOfferId} />;
    case 'product':
      return <ProductDetailView />;
    case 'custom-design':
      return <CustomDesignView />;
    case 'b2b':
      return <B2BView />;
    case 'our-story':
      return <OurStoryView />;
    case 'events':
      return <EventsView />;
    case 'projects':
      return <ProjectsView />;
    case 'checkout':
      return <CheckoutView />;
    case 'confirmation':
      return <OrderConfirmationView />;
    case 'account':
      return <AccountView />;
    case 'admin':
    case 'dashboard':
      return <AdminDashboard />;
    case 'shipping':
      return <ShippingView />;
    case 'returns':
      return <ReturnsView />;
    case 'faq':
      return <FaqView />;
    case 'contact':
      return <ContactView />;
    case 'privacy':
      return <PrivacyView />;
    case 'terms':
      return <TermsView />;
    default:
      return null;
  }
}
