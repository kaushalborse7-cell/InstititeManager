import { afterEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '@/providers/AppProviders';
import { useAuthStore } from '@/store/useAuthStore';
import { LearningPage } from '../pages/LearningPage';

function renderLearning(props?: { title?: string; defaultTabLabel?: string }) {
  return render(
    <AppProviders>
      <MemoryRouter>
        <LearningPage {...props} />
      </MemoryRouter>
    </AppProviders>,
  );
}

describe('LearningPage', () => {
  afterEach(() => {
    useAuthStore.getState().clearSession();
  });

  it('renders all 5 backend-supported tabs and role-appropriate actions for ADMIN', async () => {
    const user = userEvent.setup();
    useAuthStore.getState().enterDevelopmentPreview('ADMIN');
    renderLearning();

    expect(screen.getByRole('heading', { name: 'Learning Management' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Study Materials' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Homework' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Submissions' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Doubts' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Syllabus' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Share Material/i })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Homework' }));
    expect(screen.getByRole('button', { name: /Create Assignment/i })).toBeInTheDocument();
  });

  it('hides authoring buttons for STUDENT role and respects defaultTabLabel', () => {
    useAuthStore.getState().enterDevelopmentPreview('STUDENT');
    renderLearning({ title: 'Ask Doubt', defaultTabLabel: 'Doubts' });

    expect(screen.getByRole('heading', { name: 'Ask Doubt' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Share Material/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ask Doubt/i })).toBeInTheDocument();
  });
});
