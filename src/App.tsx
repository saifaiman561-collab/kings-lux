import React, { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider, useStore } from './context/StoreContext';
import StoreBackdrop from './components/StoreBackdrop';
import StoreHeader from './components/StoreHeader';
import BottomNav from './components/BottomNav';
import OfflineIndicator from './components/OfflineIndicator';
import AgeGateModal from './components/AgeGateModal';
import Home from './pages/Home';

const GiftModal = lazy(() => import('./components/GiftModal'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const CategoryPage = lazy(() => import('./pages/CategoryPage'));
const FavoritesPage = lazy(() => import('./pages/FavoritesPage'));
const SearchPage = lazy(() => import('./pages/SearchPage'));
const ProductDetails = lazy(() => import('./pages/ProductDetails'));
const Cart = lazy(() => import('./pages/Cart'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const AccountSubPage = lazy(() => import('./pages/AccountSubPage'));
const StaticCmsPage = lazy(() => import('./pages/StaticCmsPage'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));

const AGE_VERIFIED_SESSION_KEY = 'kings_lux_age_verified_18';

function RouteLoadingFallback() {
  return (
    <main className="mx-auto max-w-7xl px-3 sm:px-6 pt-4 pb-28 space-y-4">
      <div className="h-36 rounded-3xl kings-shimmer" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="h-52 rounded-2xl kings-shimmer" />
        <div className="h-52 rounded-2xl kings-shimmer" />
      </div>
    </main>
  );
}

function AppShell() {
  const location = useLocation();
  const { cms, adminUnlocked, lockAdmin } = useStore() as {
    cms: { general: { storeName: string; logoUrl?: string } };
    adminUnlocked: boolean;
    lockAdmin: () => void;
  };
  const isAdminRoute = location.pathname.startsWith('/admin');

  const [ageVerified, setAgeVerified] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(AGE_VERIFIED_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  });

  const handleConfirmAge = () => {
    setAgeVerified(true);
    try {
      sessionStorage.setItem(AGE_VERIFIED_SESSION_KEY, '1');
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!isAdminRoute && adminUnlocked) {
      lockAdmin();
    }
  }, [isAdminRoute, adminUnlocked, lockAdmin]);

  return (
    <div className="relative min-h-screen-safe flex flex-col bg-[#07060A] text-[#FFF6E8]">
      <StoreBackdrop />
      <OfflineIndicator />

      {!isAdminRoute && <StoreHeader />}

      <div key={location.pathname} className="relative z-10 flex-1 route-fade-enter">
        <Suspense fallback={<RouteLoadingFallback />}>
          <Routes location={location}>
            <Route path="/" element={<Home />} />
            <Route path="/categories" element={<CategoriesPage />} />
            <Route path="/category/:id" element={<CategoryPage />} />
            <Route path="/offers" element={<Navigate to="/" replace />} />
            <Route path="/favorites" element={<FavoritesPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/product/:id" element={<ProductDetails />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/orders" element={<AccountSubPage fixedSub="orders" />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/account/:sub" element={<AccountSubPage />} />
            <Route path="/page/:slug" element={<StaticCmsPage />} />
            <Route path="/admin" element={<AdminPanel />} />
            <Route path="/admin/login" element={<AdminPanel />} />
            <Route path="*" element={<Home />} />
          </Routes>
        </Suspense>
      </div>

      {!isAdminRoute && <BottomNav />}
      {!isAdminRoute && ageVerified && (
        <Suspense fallback={null}>
          <GiftModal />
        </Suspense>
      )}
      {!isAdminRoute && !ageVerified && (
        <AgeGateModal
          storeName={cms?.general?.storeName || 'KINGS LUX'}
          logoUrl={cms?.general?.logoUrl}
          onConfirm={handleConfirmAge}
        />
      )}
    </div>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#07060A] text-[#FFF6E8] p-6"
        >
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-2xl btn-gold-metallic px-6 py-3 text-sm"
          >
            ↻
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <StoreProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </StoreProvider>
    </AppErrorBoundary>
  );
}
