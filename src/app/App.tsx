import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { Layout } from './Layout'
import { DashboardPage } from '../pages/DashboardPage'
import { IntelligencePage } from '../pages/IntelligencePage'
import { SimulatorPage } from '../pages/SimulatorPage'
import { PlannerPage } from '../pages/PlannerPage'
import { DiseasesPage } from '../pages/DiseasesPage'
import { PreventionPage } from '../pages/PreventionPage'
import { AboutPage } from '../pages/AboutPage'
import { NotFoundPage } from '../pages/NotFoundPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<DashboardPage />} />
          <Route path="intelligence" element={<IntelligencePage />} />
          <Route path="simulator" element={<SimulatorPage />} />
          <Route path="planner" element={<PlannerPage />} />
          <Route path="diseases" element={<DiseasesPage />} />
          <Route path="prevention" element={<PreventionPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
