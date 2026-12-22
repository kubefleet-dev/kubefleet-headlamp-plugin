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
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolvePlacementApiVersion } from './fleetApi';

vi.mock('@kinvolk/headlamp-plugin/lib', () => ({
  ApiProxy: { request: vi.fn() },
}));

const request = vi.mocked(ApiProxy.request);

beforeEach(() => {
  request.mockReset();
});

describe('resolvePlacementApiVersion', () => {
  it('prefers v1 when the resource is served', async () => {
    request.mockResolvedValue({ resources: [{ name: 'resourceplacements' }] });

    await expect(resolvePlacementApiVersion('resourceplacements', 'hub')).resolves.toBe('v1');
    expect(request).toHaveBeenCalledOnce();
    expect(request).toHaveBeenCalledWith(
      '/apis/placement.kubernetes-fleet.io/v1',
      { cluster: 'hub' },
      false
    );
  });

  it.each([
    ['missing version', () => request.mockRejectedValueOnce({ status: 404 })],
    ['missing resource', () => request.mockResolvedValueOnce({ resources: [] })],
  ])('falls back to v1beta1 for a %s', async (_reason, setup) => {
    setup();
    request.mockResolvedValueOnce({ resources: [{ name: 'resourceplacements' }] });

    await expect(resolvePlacementApiVersion('resourceplacements')).resolves.toBe('v1beta1');
    expect(request).toHaveBeenLastCalledWith(
      '/apis/placement.kubernetes-fleet.io/v1beta1',
      {},
      false
    );
  });

  it('reports missing resources instead of choosing an unsupported version', async () => {
    request.mockResolvedValue({ resources: [] });

    await expect(resolvePlacementApiVersion('resourceplacements')).rejects.toThrow(
      'Neither v1 nor v1beta1 is available'
    );
  });

  it('does not hide authorization or discovery errors by falling back', async () => {
    const forbidden = Object.assign(new Error('Forbidden'), { status: 403 });
    request.mockRejectedValue(forbidden);
    await expect(resolvePlacementApiVersion('resourceplacements')).rejects.toBe(forbidden);
    expect(request).toHaveBeenCalledOnce();

    request.mockReset();
    request.mockResolvedValue({});
    await expect(resolvePlacementApiVersion('resourceplacements')).rejects.toThrow(
      'Invalid API discovery response'
    );
    expect(request).toHaveBeenCalledOnce();
  });
});
