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
import HeadlampEditorDialog, {
  EditorDialogProps,
} from '@kinvolk/headlamp-plugin/lib/components/common/Resource/EditorDialog';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import * as yaml from 'js-yaml';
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

vi.mock('@monaco-editor/react', () => ({
  Editor: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <textarea
      data-testid="rollout-editor"
      value={value}
      onChange={event => onChange(event.target.value)}
    />
  ),
  DiffEditor: () => null,
}));

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock('react-redux', () => ({ useDispatch: () => vi.fn() }));
vi.mock('@kinvolk/headlamp-plugin/lib/i18n/config', () => ({}));
vi.mock('@kinvolk/headlamp-plugin/lib/components/App/themeSlice', () => ({
  useCurrentAppTheme: () => ({ base: 'light' }),
}));
vi.mock('@kinvolk/headlamp-plugin/lib/components/globalSearch/useLocalStorageState', () => ({
  useLocalStorageState: (_key: string, initial: boolean) => [initial, vi.fn()],
}));
vi.mock('@kinvolk/headlamp-plugin/lib/redux/headlampEventSlice', () => ({
  HeadlampEventType: { CREATE_RESOURCE: 'create' },
  EventStatus: { CONFIRMED: 'confirmed' },
  useEventCallback: () => vi.fn(),
}));
vi.mock('@kinvolk/headlamp-plugin/lib/redux/clusterActionSlice', () => ({
  clusterAction: vi.fn(),
}));
vi.mock('@kinvolk/headlamp-plugin/lib/lib/cluster', () => ({ getCluster: () => '' }));
vi.mock('@kinvolk/headlamp-plugin/lib/lib/k8s/api/v1/apply', () => ({ apply: vi.fn() }));
vi.mock('@kinvolk/headlamp-plugin/lib/lib/util', () => ({ useId: () => 'editor-id' }));
vi.mock('@kinvolk/headlamp-plugin/lib/components/common/ConfirmButton', () => ({
  default: () => null,
}));
vi.mock('@kinvolk/headlamp-plugin/lib/components/common/Dialog', () => ({
  Dialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock('@kinvolk/headlamp-plugin/lib/components/common/Tabs', () => ({
  default: ({ tabs }: { tabs: { component: ReactNode }[] }) => <>{tabs[0].component}</>,
}));
vi.mock('@kinvolk/headlamp-plugin/lib/components/common/Resource/DocsViewer', () => ({
  default: () => null,
}));
vi.mock('@kinvolk/headlamp-plugin/lib/components/common/Resource/SimpleEditor', () => ({
  default: () => null,
}));
vi.mock('@kinvolk/headlamp-plugin/lib/components/common/Resource/UploadDialog', () => ({
  UploadDialog: () => null,
}));

vi.mock('@kinvolk/headlamp-plugin/lib/CommonComponents', () => ({
  CreateResourceButton: () => null,
  DateLabel: () => null,
  EditorDialog: (props: EditorDialogProps) => <HeadlampEditorDialog {...props} />,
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

    const editor = await screen.findByTestId('rollout-editor');
    const validYaml = (editor as HTMLTextAreaElement).value;
    const template = yaml.load(validYaml);
    expect(template).toMatchObject({
      apiVersion: `placement.kubernetes-fleet.io/${version}`,
      kind,
      spec: { policy: { placementType: 'PickAll' } },
    });
    expect(screen.getByRole('button', { name: /Create .*Placement Policy/ })).toHaveProperty(
      'disabled',
      false
    );

    fireEvent.change(editor, { target: { value: 'invalid: [' } });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Create .*Placement Policy/ })).toHaveProperty(
        'disabled',
        true
      )
    );

    fireEvent.change(editor, { target: { value: validYaml } });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Create .*Placement Policy/ })).toHaveProperty(
        'disabled',
        false
      )
    );

    fireEvent.change(editor, { target: { value: 'invalid: [' } });
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Create .*Placement Policy/ })).toHaveProperty(
        'disabled',
        true
      )
    );
    fireEvent.click(screen.getByRole('button', { name: 'translation|Close' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Rollout to members' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: /Create .*Placement Policy/ })).toHaveProperty(
        'disabled',
        false
      )
    );
  });
});
