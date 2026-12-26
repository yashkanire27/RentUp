import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { MainLayout } from './layouts/MainLayout.jsx';
import { HomePage } from './pages/HomePage.jsx';
import { ExplorePage } from './pages/ExplorePage.jsx';
import { CategoriesPage } from './pages/CategoriesPage.jsx';
import { HowItWorksPage } from './pages/HowItWorksPage.jsx';
import { ListingDetailPage } from './pages/ListingDetailPage.jsx';
import { ListItemPage } from './pages/ListItemPage.jsx';
import { LoginPage, RegisterPage, VerifyPage } from './pages/AuthPages.jsx';
import {
  MessagesPage,
  OwnerDashboardPage,
  RenterDashboardPage,
} from './pages/Dashboards.jsx';
import { RentalDetailPage } from './pages/RentalDetailPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/categories" element={<CategoriesPage />} />
              <Route path="/how-it-works" element={<HowItWorksPage />} />
              <Route path="/listings/:id" element={<ListingDetailPage />} />
              <Route path="/list-item" element={<ListItemPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/verify" element={<VerifyPage />} />
              <Route path="/dashboard/renter" element={<RenterDashboardPage />} />
              <Route path="/dashboard/owner" element={<OwnerDashboardPage />} />
              <Route path="/messages" element={<MessagesPage />} />
              <Route path="/rentals/:id" element={<RentalDetailPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
