import React from 'react';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import * as useAuthMock from '../../../../../hooks/useAuth';
import { createStore } from '../../../../../store/configureStore';
import eventService from '../../../../../store/services/eventService';
import { Event } from '../../../../../store/types';
import { mockUserCreator } from '../../../../../test-utils/mocks/user';
import renderWithProviders from '../../../../../test-utils/renderWithProviders';
import { defaultValues } from '../../../../../utils/entities/event';
import ModifyEventPageContainer from '../ModifyEventPageContainer';
import NewEventPageContainer from '../NewEventPageContainer';

const { submitFailure } = vi.hoisted(() => ({ submitFailure: vi.fn() }));

vi.mock('../../EventPage', () => ({
  default: ({
    handleSubmit,
  }: {
    handleSubmit: (event: Event) => Promise<void>;
  }) => (
    <button
      onClick={() => void handleSubmit(defaultValues).catch(submitFailure)}
    >
      Submit
    </button>
  ),
}));

describe.each([
  {
    name: 'new',
    Component: NewEventPageContainer,
    method: 'create' as const,
    destination: '/en/event/submitted',
    successMessage: 'notification.form.event.created',
  },
  {
    name: 'modify',
    Component: ModifyEventPageContainer,
    method: 'modify' as const,
    destination: '/en/admin/events/manage',
    successMessage: 'notification.form.event.modified',
  },
])(
  '$name event submission',
  ({ Component, method, destination, successMessage }) => {
    beforeEach(() => {
      submitFailure.mockClear();
      vi.spyOn(useAuthMock, 'default').mockReturnValue({
        authenticated: true,
        user: mockUserCreator(),
        getApiToken: () => 'mockApiToken',
        login: vi.fn(),
        logout: vi.fn(),
        loggingOut: false,
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    const renderComponent = () => {
      const store = createStore();
      renderWithProviders(
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route path="/" element={<Component />} />
            <Route path={destination} element={<div>Destination</div>} />
          </Routes>
        </MemoryRouter>,
        { store }
      );
      return store;
    };

    it('stays on the form and reports a failed save', async () => {
      const error = new Error('HTTP error! status: 400');
      vi.spyOn(eventService, method).mockRejectedValue(error);
      const store = renderComponent();

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

      await waitFor(() => expect(submitFailure).toHaveBeenCalledWith(error));
      expect(
        screen.getByRole('button', { name: 'Submit' })
      ).toBeInTheDocument();
      expect(screen.queryByText('Destination')).not.toBeInTheDocument();
      expect(
        Object.values(store.getState().notifications.notifications)
      ).toEqual([
        expect.objectContaining({
          color: 'danger',
          message: 'notification.generic.error',
        }),
      ]);
    });

    it('navigates and reports success after a successful save', async () => {
      vi.spyOn(eventService, method).mockResolvedValue(defaultValues);
      const store = renderComponent();

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

      expect(await screen.findByText('Destination')).toBeInTheDocument();
      expect(submitFailure).not.toHaveBeenCalled();
      expect(
        Object.values(store.getState().notifications.notifications)
      ).toEqual([
        expect.objectContaining({ color: 'success', message: successMessage }),
      ]);
    });
  }
);
