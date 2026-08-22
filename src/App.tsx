/**
 * EduCity — Root Application Component
 *
 * Routes:
 * - / → Setup screen (pick grade + subject)
 * - /city → Main city view
 * - /learn/:conceptId → Learning flow (explanation → assessment → feedback)
 * - /dashboard → Knowledge tracking dashboard
 * - /dashboard/teacher → Teacher/parent read-only view
 */

import { Routes, Route, Navigate } from 'react-router-dom';
import { useStudent } from './state/StudentContext';
import SetupScreen from './components/setup/SetupScreen';
import CityView from './components/city/CityView';
import LearningFlow from './components/learning/LearningFlow';
import MasteryDashboard from './components/dashboard/MasteryDashboard';
import TeacherDashboard from './components/dashboard/TeacherDashboard';
import AppShell from './components/layout/AppShell';

export default function App() {
  const { state } = useStudent();
  const isSetUp = state.profile !== null && state.concepts.length > 0;

  return (
    <>
      {/* Skip link for keyboard accessibility */}
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Routes>
        {/* Setup — always accessible */}
        <Route path="/" element={<SetupScreen />} />

        {/* Protected routes — require setup */}
        <Route
          element={
            isSetUp ? <AppShell /> : <Navigate to="/" replace />
          }
        >
          <Route path="/city" element={<CityView />} />
          <Route path="/learn/:conceptId" element={<LearningFlow />} />
          <Route path="/dashboard" element={<MasteryDashboard />} />
          <Route path="/dashboard/teacher" element={<TeacherDashboard />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
