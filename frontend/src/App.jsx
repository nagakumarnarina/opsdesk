import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import { AuthProvider } from './context/AuthContext'
import AppLayout from './layouts/AppLayout'
import Employees from './pages/Employees'
import Login from './pages/Login'
import MonthlyPayroll from './pages/MonthlyPayroll'
import PayslipHistory from './pages/PayslipHistory'
import UserManagement from './pages/UserManagement'

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route
                path="/payroll/monthly"
                element={
                  <ProtectedRoute requireModule="payroll">
                    <MonthlyPayroll />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/payroll/employees"
                element={
                  <ProtectedRoute requireModule="payroll">
                    <Employees />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/payroll/history"
                element={
                  <ProtectedRoute requireModule="payroll">
                    <PayslipHistory />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute requireSuperuser>
                    <UserManagement />
                  </ProtectedRoute>
                }
              />
            </Route>
          </Route>

          <Route path="/" element={<Navigate to="/payroll/monthly" replace />} />
          <Route path="*" element={<Navigate to="/payroll/monthly" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

