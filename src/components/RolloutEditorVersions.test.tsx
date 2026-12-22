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
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StagedResourceDetailsCapability } from './StagedResourceDetailsCapability';
import { StagedResourcesCapability } from './StagedResourcesCapability';

vi.mock('@kinvolk/headlamp-plugin/lib', () => ({
  ApiProxy: { request: vi.fn() },
  K8s: { ResourceClasses: { Namespace: {} } },
}));

vi.mock('react-router-dom', () => ({
  useParams: () => ({ namespace: 'team' }),
}));

vi.mock('@kinvolk/headlamp-plugin/lib/CommonComponents', () => ({
  CreateResourceButton: () => null,
  DateLabel: () => null,
  EditorDialog: ({ open, item }: { open: boolean; item: object }) =>
    open ? <pre data-testid="rollout-template">{JSON.stringify(item)}</pre> : null,
  Link: ({ children }: { children: ReactNode }) => <>{children}</>,
  SectionBox: ({ children }: { children: ReactNode }) => <>{children}</>,
  StatusLabel: ({ children }: { children: ReactNode }) => <>{children}</>,
  Table: ({
    data,
    renderRowSelectionToolbar,
  }: {
    data: object[];
    renderRowSelectionToolbar: (props: object) => ReactNode;
  }) =>
    data.length
      ? renderRowSelectionToolbar({
          table: { getSelectedRowModel: () => ({ rows: data.map(original => ({ original })) }) },
        })
      : null,
}));

const request = vi.mocked(ApiProxy.request);

afterEach(() => {
  cleanup();
  request.mockReset();
});

describe('rollout placement editors', () => {
  it.each([
    ['cluster', 'v1', StagedResourcesCapability, 'ClusterResourcePlacement'],
    ['namespace', 'v1beta1', StagedResourceDetailsCapability, 'ResourcePlacement'],
  ])('opens the %s editor with the discovered %s API', async (_scope, version, Component, kind) => {
    request.mockImplementation(async path => {
      if (path === '/api/v1') {
        return {
          resources: [
            { name: 'namespaces', kind: 'Namespace', namespaced: false, verbs: ['list'] },
            { name: 'configmaps', kind: 'ConfigMap', namespaced: true, verbs: ['list'] },
          ],
        };
      }
      if (path === '/apis') {
        return { groups: [] };
      }
      if (path === '/api/v1/namespaces') {
        return { items: [{ metadata: { name: 'team', uid: 'team' } }] };
      }
      if (path === '/api/v1/namespaces/team/configmaps') {
        return { items: [{ metadata: { name: 'config', uid: 'config', namespace: 'team' } }] };
      }
      if (path === `/apis/placement.kubernetes-fleet.io/${version}`) {
        return {
          resources: [{ name: 'clusterresourceplacements' }, { name: 'resourceplacements' }],
        };
      }
      throw Object.assign(new Error(`Unexpected request: ${path}`), { status: 404 });
    });

    render(<Component />);
    fireEvent.click(await screen.findByRole('button', { name: 'Rollout to members' }));

    const template = JSON.parse((await screen.findByTestId('rollout-template')).textContent || '');
    expect(template).toMatchObject({
      apiVersion: `placement.kubernetes-fleet.io/${version}`,
      kind,
      spec: { policy: { placementType: 'PickAll' } },
    });
    expect(template.spec.resourceSelectors).toHaveLength(1);
  });
});
