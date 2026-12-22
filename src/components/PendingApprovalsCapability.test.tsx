/*
 * Copyright 2026 The KubeFleet Authors.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { ApiProxy } from '@kinvolk/headlamp-plugin/lib';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PendingApprovalsCapability } from './PendingApprovalsCapability';

vi.mock('@kinvolk/headlamp-plugin/lib', () => ({
  ApiProxy: { request: vi.fn() },
}));

vi.mock('@kinvolk/headlamp-plugin/lib/CommonComponents', () => ({
  Link: ({ children }: { children: ReactNode }) => <>{children}</>,
  SectionBox: ({ children }: { children: ReactNode }) => <>{children}</>,
  ResourceListView: ({
    data,
    actions,
  }: {
    data: object[];
    actions: { action: (props: object) => ReactNode }[];
  }) => actions[0].action({ item: data[0], closeMenu: () => {} }),
}));

vi.mock('./ApprovalDialog', () => ({
  ApprovalDialog: ({
    open,
    onSubmit,
    error,
  }: {
    open: boolean;
    onSubmit: (message: string) => void;
    error: string;
  }) =>
    open ? (
      <>
        <button onClick={() => onSubmit('approved')}>Submit approval</button>
        <div>{error}</div>
      </>
    ) : null,
}));

const request = vi.mocked(ApiProxy.request);

afterEach(() => {
  cleanup();
  request.mockReset();
});

describe('pending approval API versions', () => {
  it.each([
    ['v1', '', 'clusterapprovalrequests'],
    ['v1beta1', 'team', 'namespaces/team/approvalrequests'],
  ])('patches a %s approval through its served API', async (version, namespace, resourcePath) => {
    request.mockRejectedValue(new Error('Patch rejected'));
    const approval = {
      cluster: 'hub',
      getName: () => 'approval',
      getNamespace: () => namespace,
      jsonData: { apiVersion: `placement.kubernetes-fleet.io/${version}` },
    };

    render(
      <PendingApprovalsCapability clusterApprovalRequests={[approval]} approvalRequests={[]} />
    );
    fireEvent.click(screen.getByRole('menuitem', { name: 'Approve' }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit approval' }));

    const path = `/apis/placement.kubernetes-fleet.io/${version}/${resourcePath}/approval/status`;
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith(
        path,
        expect.objectContaining({ method: 'PATCH', cluster: 'hub' })
      )
    );
    expect(await screen.findByText(new RegExp(`Patch rejected.*Path: ${path}`, 's'))).toBeTruthy();
  });
});
