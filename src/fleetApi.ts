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

export const PLACEMENT_API_GROUP = 'placement.kubernetes-fleet.io';
export type FleetApiVersion = 'v1' | 'v1beta1';
export const FLEET_API_VERSIONS: FleetApiVersion[] = ['v1', 'v1beta1'];

export async function resolvePlacementApiVersion(
  pluralName: string,
  cluster?: string
): Promise<FleetApiVersion> {
  for (const version of FLEET_API_VERSIONS) {
    let response: { resources?: { name?: string }[] };
    try {
      response = await ApiProxy.request(
        `/apis/${PLACEMENT_API_GROUP}/${version}`,
        cluster ? { cluster } : {},
        false
      );
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'status' in error &&
        error.status === 404
      ) {
        continue;
      }
      throw error;
    }

    if (!Array.isArray(response?.resources)) {
      throw new Error(`Invalid API discovery response for ${PLACEMENT_API_GROUP}/${version}.`);
    }
    if (response.resources.some(resource => resource.name === pluralName)) {
      return version;
    }
  }

  throw new Error(`Neither v1 nor v1beta1 is available for ${pluralName}.`);
}
