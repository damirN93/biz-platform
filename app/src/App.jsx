import { useMemo, useState } from 'react';
import { recommend, wizardQuestions } from '../../src/engine/legalWizard.js';
import taxRules from '../../data/tax-rules-2026.json';
import NavBar from './components/NavBar.jsx';
import ModelScreen from './screens/ModelScreen.jsx';
import WizardScreen from './screens/WizardScreen.jsx';
import RoadmapScreen from './screens/RoadmapScreen.jsx';
import AssumptionsScreen from './screens/AssumptionsScreen.jsx';

const defaultAnswers = Object.fromEntries(wizardQuestions.map((q) => [q.key, q.default]));

export default function App() {
  const [view, setView] = useState('model');
  const [answers, setAnswers] = useState(defaultAnswers);

  const recommendation = useMemo(() => recommend(answers, taxRules), [answers]);

  return (
    <>
      <NavBar view={view} onNavigate={setView} />
      {view === 'model' && <ModelScreen />}
      {view === 'wizard' && (
        <WizardScreen
          answers={answers}
          setAnswers={setAnswers}
          recommendation={recommendation}
          onGoToRoadmap={() => setView('roadmap')}
        />
      )}
      {view === 'roadmap' && <RoadmapScreen recommendation={recommendation} answers={answers} />}
      {view === 'assumptions' && <AssumptionsScreen />}
    </>
  );
}
