import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { StoreLayout } from './components/Layout';
import { Spinner } from './components/ui';
import { CartProvider } from './lib/cart';
import { StoreProvider } from './lib/store';
import CartPage from './pages/CartPage';
import CategoryPage from './pages/CategoryPage';
import CheckoutPage from './pages/CheckoutPage';
import Home from './pages/Home';
import { ContactPage, InfoPage, SearchPage } from './pages/InfoPages';
import NotFound from './pages/NotFound';
import OrderSuccess from './pages/OrderSuccess';
import ProductPage from './pages/ProductPage';

// The dashboard is a separate bundle so shoppers never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'));

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <StoreProvider>
        <Routes>
          <Route
            path="/admin/*"
            element={
              <Suspense fallback={<Spinner />}>
                <AdminApp />
              </Suspense>
            }
          />
          <Route
            element={
              <CartProvider>
                <StoreLayout />
              </CartProvider>
            }
          >
            <Route index element={<Home />} />
            <Route path="c/:category" element={<CategoryPage />} />
            <Route path="p/:id" element={<ProductPage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="checkout" element={<CheckoutPage />} />
            <Route path="order/success" element={<OrderSuccess />} />
            <Route path="search" element={<SearchPage />} />
            <Route path="about" element={<InfoPage page="about" />} />
            <Route path="shipping" element={<InfoPage page="shipping" />} />
            <Route path="returns" element={<InfoPage page="returns" />} />
            <Route path="privacy" element={<InfoPage page="privacy" />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </StoreProvider>
    </BrowserRouter>
  );
}
