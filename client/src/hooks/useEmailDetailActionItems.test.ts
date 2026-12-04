import { act, renderHook } from '@testing-library/react';
import axios from 'axios';
import { Email } from 'types/email';

import { API_URL } from 'config/api';

import { useEmailDetailActionItems } from './useEmailDetailActionItems';

vi.mock('axios');
vi.mock('utils/posthog', () => ({ captureEvent: vi.fn() }));
const mockedAxios = vi.mocked(axios, true);

type ActionItem = { id?: string; description: string; isCompleted: boolean; source: string };

const EMAIL = { id: 'email-1', threadId: 'thread-1' } as Email;
const AI_ITEM: ActionItem = { id: 'a1', description: 'scheduling stuff', isCompleted: false, source: 'llm' };

function renderEditHook() {
  let items: ActionItem[] = [AI_ITEM];
  const setActionItems = vi.fn((updater: ActionItem[] | ((prev: ActionItem[]) => ActionItem[])) => {
    items = typeof updater === 'function' ? updater(items) : updater;
  });
  const { result } = renderHook(() =>
    useEmailDetailActionItems({
      id: EMAIL.id,
      email: EMAIL,
      actionItems: items,
      newActionItem: '',
      setActionItems,
      setNewActionItem: vi.fn(),
      setIsGeneratingSummary: vi.fn(),
    })
  );
  return { result, currentItems: () => items };
}

describe('useEmailDetailActionItems — handleEditActionItem', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('shows the new text as the user’s own at once and saves it', async () => {
    mockedAxios.put.mockResolvedValue({ data: {} });
    const { result, currentItems } = renderEditHook();

    await act(() => result.current.handleEditActionItem('a1', 'Book a call with Sam'));

    expect(currentItems()[0]).toMatchObject({ description: 'Book a call with Sam', source: 'user' });
    expect(mockedAxios.put).toHaveBeenCalledWith(`${API_URL}/action-items/a1`, { description: 'Book a call with Sam' });
  });

  it('reloads the list from the server when the save fails', async () => {
    mockedAxios.put.mockRejectedValue(new Error('offline'));
    mockedAxios.get.mockResolvedValue({ data: [AI_ITEM] });
    const { result, currentItems } = renderEditHook();

    await act(() => result.current.handleEditActionItem('a1', 'Book a call with Sam'));

    expect(mockedAxios.get).toHaveBeenCalledWith(`${API_URL}/action-items?emailId=${EMAIL.id}`);
    expect(currentItems()).toEqual([AI_ITEM]);
  });
});
