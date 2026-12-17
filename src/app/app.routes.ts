import { Routes, type RedirectFunction } from '@angular/router';
import { AGENCY_REGISTRATION } from './core/feature-flags/feature-flags.service';
import { featureGuard } from './core/feature-flags/feature-flags.guards';
import { authGuard } from './core/auth/guards/auth.guard';
import { passwordChangeGuard } from './core/auth/guards/password-change.guard';
import { roleGuard } from './core/auth/guards/role.guard';
import { unsavedChangesGuard } from './shared/components/unsaved-changes.guard';

/**
 * Application routing shells.
 *
 * Login and register are public. Mandatory password change is authenticated and has no
 * sidebar. Every other authenticated screen renders inside `AdminShellComponent`.
 * `roleGuard` still decides what is rendered; Row Level Security authorizes the data.
 */

const publicRoutes: Routes = [
  {
    path: 'login',
    title: 'Iniciar sesión',
    loadComponent: () =>
      import('./features/auth/login/login.component').then((m) => m.LoginComponent),
  },
  // Password recovery. Both screens are public: the first needs no session, and the second
  // opens the recovery session itself from the email link (migration 075).
  {
    path: 'forgot-password',
    title: 'Recuperar contraseña',
    loadComponent: () =>
      import('./features/auth/forgot-password/forgot-password.component').then(
        (m) => m.ForgotPasswordComponent,
      ),
  },
  {
    path: 'reset-password',
    title: 'Nueva contraseña',
    loadComponent: () =>
      import('./features/auth/reset-password/reset-password.component').then(
        (m) => m.ResetPasswordComponent,
      ),
  },
  {
    path: 'register',
    canActivate: [featureGuard(AGENCY_REGISTRATION, '/login?reason=registration-unavailable')],
    title: 'Registrar agencia',
    loadComponent: () =>
      import('./features/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  // Public proposal link (feature 005): no shell, no authGuard — `get_public_quotation`
  // resolves the opaque token and returns no customer data (contracts §4 and §6).
  {
    path: 'q/:token',
    title: 'Propuesta de viaje',
    data: { titleSuffix: false },
    loadComponent: () =>
      import('./features/public-quotation/public-quotation.component').then(
        (m) => m.PublicQuotationComponent,
      ),
  },
  {
    path: 'r/:token',
    title: 'Voucher de viaje',
    data: { titleSuffix: false },
    loadComponent: () =>
      import('./features/public-voucher/public-voucher.component').then(
        (m) => m.PublicVoucherComponent,
      ),
  },
];

const redirectParam =
  (prefix: string): RedirectFunction =>
  ({ params }) =>
    `${prefix}/${params['id']}`;

const protectedRoutes: Routes = [
  {
    path: 'change-password',
    canActivate: [authGuard, passwordChangeGuard],
    title: 'Cambiar contraseña',
    loadComponent: () =>
      import('./features/auth/change-password/change-password.component').then(
        (m) => m.ChangePasswordComponent,
      ),
  },
  {
    path: '',
    canActivate: [authGuard, passwordChangeGuard],
    loadComponent: () =>
      import('./shared/layout/admin-shell.component').then((m) => m.AdminShellComponent),
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'reports',
        canActivate: [roleGuard('agent')],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'funnel' },
          {
            path: 'funnel',
            title: 'Reporte de embudo',
            loadComponent: () =>
              import('./features/analytics/funnel/funnel-report.component').then(
                (m) => m.FunnelReportComponent,
              ),
          },
          {
            path: 'ops',
            canActivate: [roleGuard('operator')],
            title: 'Reporte de tiempos',
            loadComponent: () =>
              import('./features/analytics/ops/ops-report.component').then(
                (m) => m.OpsReportComponent,
              ),
          },
          {
            path: 'products',
            canActivate: [roleGuard('operator')],
            title: 'Reporte de productos',
            loadComponent: () =>
              import('./features/analytics/sales/sales-report.component').then(
                (m) => m.SalesReportComponent,
              ),
          },
        ],
      },
      {
        path: 'sales',
        canActivate: [roleGuard('agent')],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'requests' },
          {
            path: 'requests',
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Solicitudes',
                loadComponent: () =>
                  import('./features/sales/requests/request-list/request-list.component').then(
                    (m) => m.RequestListComponent,
                  ),
              },
              {
                path: 'new',
                canDeactivate: [unsavedChangesGuard],
                title: 'Nueva solicitud',
                loadComponent: () =>
                  import('./features/sales/requests/request-intake/request-intake.component').then(
                    (m) => m.RequestIntakeComponent,
                  ),
              },
              {
                path: ':id',
                title: 'Solicitud',
                loadComponent: () =>
                  import('./features/sales/requests/request-detail/request-detail.component').then(
                    (m) => m.RequestDetailComponent,
                  ),
              },
            ],
          },
          {
            path: 'pre-reservations',
            canActivate: [roleGuard('agent')],
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Pre-reservas',
                loadComponent: () =>
                  import('./features/sales/pre-reservations/pre-reservation-list/pre-reservation-list.component').then(
                    (m) => m.PreReservationListComponent,
                  ),
              },
              {
                path: 'new',
                canDeactivate: [unsavedChangesGuard],
                title: 'Nueva pre-reserva',
                loadComponent: () =>
                  import('./features/sales/pre-reservations/pre-reservation-create/pre-reservation-create.component').then(
                    (m) => m.PreReservationCreateComponent,
                  ),
              },
              {
                path: ':id',
                title: 'Pre-reserva',
                loadComponent: () =>
                  import('./features/sales/pre-reservations/pre-reservation-detail/pre-reservation-detail.component').then(
                    (m) => m.PreReservationDetailComponent,
                  ),
              },
            ],
          },
          {
            path: 'quotations',
            canActivate: [roleGuard('agent')],
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Cotizaciones',
                loadComponent: () =>
                  import('./features/sales/quotations/quotation-list/quotation-list.component').then(
                    (m) => m.QuotationListComponent,
                  ),
              },
              {
                path: 'new',
                canDeactivate: [unsavedChangesGuard],
                title: 'Nueva cotización',
                loadComponent: () =>
                  import('./features/sales/quotations/quotation-editor/quotation-editor.component').then(
                    (m) => m.QuotationEditorComponent,
                  ),
              },
              {
                path: ':versionId',
                canDeactivate: [unsavedChangesGuard],
                title: 'Cotización',
                loadComponent: () =>
                  import('./features/sales/quotations/quotation-editor/quotation-editor.component').then(
                    (m) => m.QuotationEditorComponent,
                  ),
              },
            ],
          },
          {
            path: 'reservations',
            canActivate: [roleGuard('agent')],
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Reservas',
                loadComponent: () =>
                  import('./features/sales/reservations/reservation-list/reservation-list.component').then(
                    (m) => m.ReservationListComponent,
                  ),
              },
              {
                path: 'new',
                canDeactivate: [unsavedChangesGuard],
                title: 'Confirmar reserva',
                loadComponent: () =>
                  import('./features/sales/reservations/reservation-confirm/reservation-confirm.component').then(
                    (m) => m.ReservationConfirmComponent,
                  ),
              },
              {
                path: ':id',
                title: 'Reserva',
                loadComponent: () =>
                  import('./features/sales/reservations/reservation-detail/reservation-detail.component').then(
                    (m) => m.ReservationDetailComponent,
                  ),
              },
            ],
          },
          {
            path: 'verification',
            canActivate: [roleGuard('operator')],
            title: 'Verificación de disponibilidad',
            loadComponent: () =>
              import('./features/sales/verification/verification-queue/verification-queue.component').then(
                (m) => m.VerificationQueueComponent,
              ),
          },
          {
            path: 'customers',
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Clientes',
                loadComponent: () =>
                  import('./features/sales/customers/customer-list/customer-list.component').then(
                    (m) => m.CustomerListComponent,
                  ),
              },
              {
                path: ':id',
                canDeactivate: [unsavedChangesGuard],
                title: 'Cliente',
                loadComponent: () =>
                  import('./features/sales/customers/customer-detail/customer-detail.component').then(
                    (m) => m.CustomerDetailComponent,
                  ),
              },
            ],
          },
        ],
      },
      {
        path: 'settings',
        canActivate: [roleGuard('admin')],
        children: [
          {
            path: 'users',
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Usuarios',
                loadComponent: () =>
                  import('./features/users/user-list/user-list.component').then(
                    (m) => m.UserListComponent,
                  ),
              },
              {
                path: 'new',
                canDeactivate: [unsavedChangesGuard],
                title: 'Nuevo usuario',
                loadComponent: () =>
                  import('./features/users/user-create/user-create.component').then(
                    (m) => m.UserCreateComponent,
                  ),
              },
              {
                path: ':id',
                title: 'Usuario',
                loadComponent: () =>
                  import('./features/users/user-detail/user-detail.component').then(
                    (m) => m.UserDetailComponent,
                  ),
              },
            ],
          },
          {
            path: 'roles',
            canActivate: [roleGuard('admin')],
            title: 'Roles y permisos',
            loadComponent: () =>
              import('./features/users/roles/roles-matrix.component').then(
                (m) => m.RolesMatrixComponent,
              ),
          },
          {
            // Organization-wide terms template (audit B-21): moved here from each quotation.
            path: 'quotation-terms',
            canDeactivate: [unsavedChangesGuard],
            title: 'Condiciones de cotización',
            loadComponent: () =>
              import('./features/sales/quotations/quotation-terms/quotation-terms.component').then(
                (m) => m.QuotationTermsComponent,
              ),
          },
          {
            path: 'audit',
            title: 'Auditoría',
            loadComponent: () =>
              import('./features/audit/audit-log/audit-log.component').then(
                (m) => m.AuditLogComponent,
              ),
          },
        ],
      },
      {
        path: 'cms',
        children: [
          {
            path: 'experiences',
            canActivate: [roleGuard('agent')],
            children: [
              {
                path: '',
                pathMatch: 'full',
                data: { productType: 'experience' },
                title: 'Experiencias',
                loadComponent: () =>
                  import('./features/catalog/products/product-list/product-list.component').then(
                    (m) => m.ProductListComponent,
                  ),
              },
              {
                path: 'new',
                canActivate: [roleGuard('operator')],
                canDeactivate: [unsavedChangesGuard],
                data: { productType: 'experience' },
                title: 'Nueva experiencia',
                loadComponent: () =>
                  import('./features/catalog/products/product-editor/product-editor.component').then(
                    (m) => m.ProductEditorComponent,
                  ),
              },
              {
                path: ':id',
                canDeactivate: [unsavedChangesGuard],
                data: { productType: 'experience' },
                title: 'Experiencia',
                loadComponent: () =>
                  import('./features/catalog/products/product-editor/product-editor.component').then(
                    (m) => m.ProductEditorComponent,
                  ),
              },
            ],
          },
          {
            path: 'accommodations',
            canActivate: [roleGuard('agent')],
            children: [
              {
                path: '',
                pathMatch: 'full',
                data: { productType: 'accommodation' },
                title: 'Alojamientos',
                loadComponent: () =>
                  import('./features/catalog/products/product-list/product-list.component').then(
                    (m) => m.ProductListComponent,
                  ),
              },
              {
                path: 'new',
                canActivate: [roleGuard('operator')],
                canDeactivate: [unsavedChangesGuard],
                data: { productType: 'accommodation' },
                title: 'Nuevo alojamiento',
                loadComponent: () =>
                  import('./features/catalog/products/product-editor/product-editor.component').then(
                    (m) => m.ProductEditorComponent,
                  ),
              },
              {
                path: ':id',
                canDeactivate: [unsavedChangesGuard],
                data: { productType: 'accommodation' },
                title: 'Alojamiento',
                loadComponent: () =>
                  import('./features/catalog/products/product-editor/product-editor.component').then(
                    (m) => m.ProductEditorComponent,
                  ),
              },
            ],
          },
          {
            path: 'packages',
            canActivate: [roleGuard('agent')],
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Paquetes',
                loadComponent: () =>
                  import('./features/catalog/packages/package-list/package-list.component').then(
                    (m) => m.PackageListComponent,
                  ),
              },
              {
                path: 'new',
                canActivate: [roleGuard('operator')],
                canDeactivate: [unsavedChangesGuard],
                title: 'Nuevo paquete',
                loadComponent: () =>
                  import('./features/catalog/packages/package-builder/package-builder.component').then(
                    (m) => m.PackageBuilderComponent,
                  ),
              },
              {
                path: ':id',
                canDeactivate: [unsavedChangesGuard],
                title: 'Paquete',
                loadComponent: () =>
                  import('./features/catalog/packages/package-builder/package-builder.component').then(
                    (m) => m.PackageBuilderComponent,
                  ),
              },
            ],
          },
          {
            // Blog (spec 013): Operator and Administrator only; Agent has no access (FR-018).
            path: 'blog',
            canActivate: [roleGuard('operator')],
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Blog',
                loadComponent: () =>
                  import('./features/blog/blog-list/blog-list.component').then(
                    (m) => m.BlogListComponent,
                  ),
              },
              {
                path: ':id',
                canDeactivate: [unsavedChangesGuard],
                title: 'Artículo del blog',
                loadComponent: () =>
                  import('./features/blog/blog-editor/blog-editor.component').then(
                    (m) => m.BlogEditorComponent,
                  ),
              },
            ],
          },
          {
            path: 'settings',
            canActivate: [roleGuard('operator')],
            children: [
              {
                path: '',
                pathMatch: 'full',
                title: 'Ajustes del catálogo',
                loadComponent: () =>
                  import('./features/catalog/catalog-settings/catalog-settings.component').then(
                    (m) => m.CatalogSettingsComponent,
                  ),
              },
              {
                path: 'categories',
                canDeactivate: [unsavedChangesGuard],
                title: 'Categorías',
                loadComponent: () =>
                  import('./features/catalog/categories/category-list.component').then(
                    (m) => m.CategoryListComponent,
                  ),
              },
              {
                path: 'public-categories',
                canDeactivate: [unsavedChangesGuard],
                title: 'Categorías públicas',
                loadComponent: () =>
                  import('./features/catalog/public-categories/public-categories.component').then(
                    (m) => m.PublicCategoriesComponent,
                  ),
              },
              {
                path: 'addons',
                children: [
                  {
                    path: '',
                    pathMatch: 'full',
                    title: 'Adicionales',
                    loadComponent: () =>
                      import('./features/catalog/addons/addon-list/addon-list.component').then(
                        (m) => m.AddonListComponent,
                      ),
                  },
                  {
                    path: 'new',
                    canDeactivate: [unsavedChangesGuard],
                    title: 'Nuevo adicional',
                    loadComponent: () =>
                      import('./features/catalog/addons/addon-form/addon-form.component').then(
                        (m) => m.AddonFormComponent,
                      ),
                  },
                  {
                    path: ':id',
                    canDeactivate: [unsavedChangesGuard],
                    title: 'Adicional',
                    loadComponent: () =>
                      import('./features/catalog/addons/addon-form/addon-form.component').then(
                        (m) => m.AddonFormComponent,
                      ),
                  },
                ],
              },
              {
                path: 'public-taxonomies',
                canDeactivate: [unsavedChangesGuard],
                title: 'Tipos y amenidades',
                loadComponent: () =>
                  import('./features/catalog/public-taxonomies/public-taxonomies.component').then(
                    (m) => m.PublicTaxonomiesComponent,
                  ),
              },
              {
                path: 'public-profile',
                canDeactivate: [unsavedChangesGuard],
                title: 'Perfil público',
                loadComponent: () =>
                  import('./features/catalog/public-profile/public-profile.component').then(
                    (m) => m.PublicProfileComponent,
                  ),
              },
              {
                path: 'public-key',
                canActivate: [roleGuard('admin')],
                title: 'Clave pública',
                loadComponent: () =>
                  import('./features/catalog/public-key/public-key.component').then(
                    (m) => m.PublicKeyComponent,
                  ),
              },
              {
                path: 'blog-migration',
                canActivate: [roleGuard('admin')],
                title: 'Migración del blog',
                loadComponent: () =>
                  import('./features/blog/blog-migration/blog-migration.component').then(
                    (m) => m.BlogMigrationComponent,
                  ),
              },
              {
                path: 'cutover',
                canActivate: [roleGuard('admin')],
                title: 'Publicación del sitio',
                loadComponent: () =>
                  import('./features/catalog/public-cutover/public-cutover.component').then(
                    (m) => m.PublicCutoverComponent,
                  ),
              },
            ],
          },
        ],
      },
      { path: 'users', pathMatch: 'full', redirectTo: '/settings/users' },
      { path: 'users/:id', redirectTo: redirectParam('/settings/users') },
      { path: 'audit', pathMatch: 'full', redirectTo: '/settings/audit' },
      { path: 'catalog', pathMatch: 'full', redirectTo: '/cms/experiences' },
      { path: 'catalog/products', pathMatch: 'full', redirectTo: '/cms/experiences' },
      { path: 'catalog/products/new', pathMatch: 'full', redirectTo: '/cms/experiences/new' },
      { path: 'catalog/products/:id', redirectTo: redirectParam('/cms/experiences') },
      { path: 'catalog/packages', pathMatch: 'full', redirectTo: '/cms/packages' },
      { path: 'catalog/packages/:id', redirectTo: redirectParam('/cms/packages') },
      { path: 'catalog/addons', pathMatch: 'full', redirectTo: '/cms/settings/addons' },
      { path: 'catalog/addons/:id', redirectTo: redirectParam('/cms/settings/addons') },
      {
        path: 'catalog/public-categories',
        pathMatch: 'full',
        redirectTo: '/cms/settings/public-categories',
      },
      { path: 'catalog/public-cutover', pathMatch: 'full', redirectTo: '/cms/settings/cutover' },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
];

export const routes: Routes = [...publicRoutes, ...protectedRoutes, { path: '**', redirectTo: '' }];
