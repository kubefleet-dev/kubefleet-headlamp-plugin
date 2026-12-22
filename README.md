# KubeFleet Manager Headlamp Plugin

[![Artifact Hub](https://img.shields.io/endpoint?url=https://artifacthub.io/badge/repository/kubefleet-manager)](https://artifacthub.io/packages/search?repo=kubefleet-manager)

A Headlamp plugin for managing KubeFleet resources via a hub cluster, providing visibility into multi-cluster fleet operations.

![KubeFleet Manager in Headlamp](https://raw.githubusercontent.com/kubefleet-dev/kubefleet-headlamp-plugin/refs/heads/main/kubfleet-manager-01.png)

## Prerequisites

The target cluster must have the [KubeFleet](https://kubefleet.dev/) CRDs and hub-agent installed. You can access the cluster using its `kubeconfig`.

The easiest way to get going is to try the [KubeFleet quickstart using kind clusters](https://kubefleet.dev/docs/getting-started/kind/) on your local computer.

The plugin supports Fleet `v1` and `v1beta1` APIs. New Fleet resource templates use `v1` when the resource is served in that version and fall back to `v1beta1` otherwise. API discovery must be accessible on the target cluster.

## Development

The plugin requires you have Headlamp (https://headlamp.dev/) available on your machine if you want an end-to-end debugging experience.

```bash
npm install
npm start   # watch mode
npm run build
npm run tsc
npm run lint
```
