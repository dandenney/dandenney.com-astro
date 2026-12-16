---
title: "005 - MOM Clinic Patient Flow Dashboard"
pubDate: '2026-07-07'
summary: Single-page Kanban dashboard for tracking patient flow across nine stages and a 100-chair treatment floor at a high-volume charity dental clinic
githubPath: '005-mom-ui'
tags: ['dashboard', 'kanban', 'product-ui', 'html']
---

**[See the live page](/experiments/005-mom-ui/index.html)**

A real-time Kanban dashboard concept for volunteer routing coordinators at a high-volume, Mission of Mercy–style charity dental clinic. Built for a large landscape monitor glanced at from a meter away over an 8-to-12-hour shift, where speed of comprehension beats decoration.

## Core model

- **Nine clinic stages**: Queue/Holding, Registration (25 stations), Medical Triage (15 chairs), Radiology (5 units), Dental Triage (10 chairs), Routing Hub, Anesthesia Staging (20 chairs, `READY` vs. `WAITING`), Clinical Treatment (a 100-chair grid rather than a list), and Exit/Pharmacy (10 stations).
- **Sequential UIDs & CDT codes**: Patients are tracked by sequential UID (`#001`, `#002`...) with CDT dental procedure codes mapped to five specialties: Hygiene, Restorative, Oral Surgery, Pedodontics, and Endodontics.
- **Clinic workflows**: Supports "Blue Sheet" re-entry flags from Exit back through the Routing Hub, and three chair statuses (occupied, available, assistance needed) mirroring the physical red/yellow/green card system.
