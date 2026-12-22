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
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CreateStagedUpdateRunForm } from './CreateStagedUpdateRunForm';

vi.mock('@kinvolk/headlamp-plugin/lib', () => ({
  ApiProxy: { request: vi.fn() },
  K8s: { ResourceClasses: { Namespace: { useList: () => [[{ getName: () => 'default' }]] } } },
}));

const request = vi.mocked(ApiProxy.request);
const placementClass = {
  useList: () => [[{ metadata: { name: 'placement', uid: 'placement' } }]],
};
const strategyClass = {
  useList: () => [[{ metadata: { name: 'strategy', uid: 'strategy' } }]],
};

afterEach(() => {
  cleanup();
  request.mockReset();
});

describe('CreateStagedUpdateRunForm', () => {
  it.each([
    ['Cluster', 'v1', 'clusterstagedupdateruns'],
    ['Namespace', 'v1beta1', 'namespaces/default/stagedupdateruns'],
  ])('previews and creates a %s run using %s', async (scope, version, resourcePath) => {
    request.mockImplementation(async (path, params) => {
      if (params?.method === 'POST') {
        return {};
      }
      if (path.endsWith(`/${version}`)) {
        return {
          resources: [{ name: 'clusterstagedupdateruns' }, { name: 'stagedupdateruns' }],
        };
      }
      throw Object.assign(new Error('Not found'), { status: 404 });
    });

    render(
      <CreateStagedUpdateRunForm
        open
        hubCluster="hub"
        clusterResourcePlacementClass={placementClass}
        resourcePlacementClass={placementClass}
        clusterStagedUpdateStrategyClass={strategyClass}
        stagedUpdateStrategyClass={strategyClass}
      />
    );

    if (scope === 'Namespace') {
      fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Scope' }));
      fireEvent.click(screen.getByRole('option', { name: 'Namespace' }));
    }

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Resource Placement' }));
    fireEvent.click(screen.getByRole('option', { name: 'placement' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Staged Rollout Strategy' }));
    fireEvent.click(screen.getByRole('option', { name: 'strategy' }));

    const preview = screen.getByRole('button', { name: 'Generate YAML' });
    await waitFor(() => expect(preview).toHaveProperty('disabled', false));
    fireEvent.click(preview);
    expect(
      screen.getByText(new RegExp(`apiVersion: placement.kubernetes-fleet.io/${version}`))
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));
    await waitFor(() => {
      expect(request).toHaveBeenCalledWith(
        `/apis/placement.kubernetes-fleet.io/${version}/${resourcePath}`,
        expect.objectContaining({
          method: 'POST',
          cluster: 'hub',
          body: expect.stringContaining(`"apiVersion":"placement.kubernetes-fleet.io/${version}"`),
        }),
        false
      );
    });
  });

  it('surfaces discovery failures and prevents creation', async () => {
    request.mockRejectedValue(Object.assign(new Error('Discovery forbidden'), { status: 403 }));
    render(
      <CreateStagedUpdateRunForm
        open
        clusterResourcePlacementClass={placementClass}
        resourcePlacementClass={placementClass}
        clusterStagedUpdateStrategyClass={strategyClass}
        stagedUpdateStrategyClass={strategyClass}
      />
    );

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Resource Placement' }));
    fireEvent.click(screen.getByRole('option', { name: 'placement' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Staged Rollout Strategy' }));
    fireEvent.click(screen.getByRole('option', { name: 'strategy' }));

    expect(await screen.findByText('Discovery forbidden')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Generate YAML' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Apply' })).toHaveProperty('disabled', true);
    expect(request).toHaveBeenCalledOnce();
  });
});
