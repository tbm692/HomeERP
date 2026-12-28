import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './hooks/useAuth';
import { useI18n } from './hooks/useI18n';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { UnitsPage } from './pages/UnitsPage';
import { StoresPage } from './pages/StoresPage';
import { SettingsPage } from './pages/SettingsPage';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { StockPage } from './pages/StockPage';
import { StockMovementsPage } from './pages/StockMovementsPage';
import { LowStockPage } from './pages/LowStockPage';
import { ScannerPage } from './pages/ScannerPage';
import { StatsOverviewPage } from './pages/StatsOverviewPage';
import { StatsPredictionsPage } from './pages/StatsPredictionsPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { OrdersPage } from './pages/OrdersPage';
import { MqttPage } from './pages/MqttPage';
import { DevicesPage } from './pages/DevicesPage';

function App() {
  const { user, loading } = useAuth();
  const { t } = useI18n();

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div>{t('app.loading')}</div>
      </div>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <LoginPage />} />
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/units" element={<UnitsPage />} />
        <Route path="/stores" element={<StoresPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/stock" element={<StockPage />} />
        <Route path="/stock-movements" element={<StockMovementsPage />} />
        <Route path="/low-stock" element={<LowStockPage />} />
        <Route path="/scanner" element={<ScannerPage />} />
        <Route path="/stats/overview" element={<StatsOverviewPage />} />
        <Route path="/stats/predictions" element={<StatsPredictionsPage />} />
        <Route path="/purchases" element={<PurchasesPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/mqtt" element={<MqttPage />} />
        <Route path="/devices" element={<DevicesPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;