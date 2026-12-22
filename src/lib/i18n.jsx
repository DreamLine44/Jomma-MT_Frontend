import { Children, createContext, cloneElement, isValidElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const LANGUAGE_KEY = 'jm_language';

const spanish = {
  'Overview': 'Resumen',
  'Transfers': 'Transferencias',
  'My Receipts': 'Mis recibos',
  'Wallets': 'Billeteras',
  'My Wallet': 'Mi billetera',
  'Funding': 'Fondos',
  'Payments': 'Pagos',
  'Payouts': 'Desembolsos',
  'Team & Access': 'Equipo y accesos',
  'Exchange Rates': 'Tipos de cambio',
  'Business Profile': 'Perfil del negocio',
  'Ledger': 'Libro contable',
  'Audit Trail': 'Registro de auditoría',
  'Notifications': 'Notificaciones',
  'Account Security': 'Seguridad de la cuenta',
  'Go to Overview': 'Ir al resumen',
  'Go to Account Security': 'Ir a seguridad de la cuenta',
  'WORKSPACE': 'ESPACIO DE TRABAJO',
  'MANAGEMENT': 'ADMINISTRACIÓN',
  'PERSONAL': 'PERSONAL',
  'OPERATIONS WORKSPACE': 'ESPACIO DE OPERACIONES',
  'TRANSFER MANAGEMENT': 'GESTIÓN DE TRANSFERENCIAS',
  'Workspace': 'Espacio de trabajo',
  'Secure workspace': 'Espacio de trabajo seguro',
  'Refresh': 'Actualizar',
  'New transfer': 'Nueva transferencia',
  'Sign out': 'Cerrar sesión',
  'Need assistance?': '¿Necesitas ayuda?',
  'Contact your system administrator for account or access support.': 'Contacta con el administrador del sistema para obtener ayuda con tu cuenta o acceso.',
  'GOOD TO SEE YOU': 'QUÉ BUENO VERTE',
  'Good morning': 'Buenos días',
  'Good afternoon': 'Buenas tardes',
  'Good evening': 'Buenas noches',
  'Here is a clear view of your transfer activity and account operations.': 'Aquí tienes una vista clara de tu actividad de transferencias y operaciones de cuenta.',
  'Track requests, review transfer progress and manage payout readiness.': 'Sigue las solicitudes, revisa el progreso de las transferencias y gestiona los desembolsos.',
  'Your approved transfers and downloadable receipts in one place.': 'Tus transferencias aprobadas y recibos descargables en un solo lugar.',
  'Monitor agent balances across EUR, GBP and GMD.': 'Supervisa los saldos de los agentes en EUR, GBP y GMD.',
  'Your available, reserved and paid-out wallet balances.': 'Tus saldos disponibles, reservados y desembolsados.',
  'Review wallet funding records and confirmation status.': 'Revisa los registros de fondos de billeteras y su estado de confirmación.',
  'A record of completed customer payouts.': 'Registro de los desembolsos completados a clientes.',
  'Your completed payouts and transfer history.': 'Tus desembolsos completados y el historial de transferencias.',
  'Manage team accounts, roles and administrator access.': 'Gestiona las cuentas del equipo, los roles y el acceso de administradores.',
  'Manage the configured currency conversion rates.': 'Gestiona los tipos de cambio configurados.',
  'Set the business name and contact details shown on downloadable receipts.': 'Configura el nombre y los datos de contacto que aparecen en los recibos descargables.',
  'Receipt branding': 'Identidad de los recibos',
  'These details appear on downloadable transaction receipts. Updates are saved to the system and audited.': 'Estos datos aparecen en los recibos de transacciones descargables. Los cambios se guardan en el sistema y quedan auditados.',
  'Business name': 'Nombre del negocio',
  'Displayed as the receipt issuer.': 'Se muestra como emisor del recibo.',
  'Business address': 'Dirección del negocio',
  'Optional · maximum 300 characters.': 'Opcional · máximo 300 caracteres.',
  'Business phone': 'Teléfono del negocio',
  'Optional · include country code when applicable.': 'Opcional · incluye el código de país cuando corresponda.',
  'Loading business profile…': 'Cargando el perfil del negocio…',
  'Save business profile': 'Guardar perfil del negocio',
  'Retry': 'Reintentar',
  'Business profile saved. Receipt branding is now up to date.': 'Perfil del negocio guardado. Los recibos ya muestran los datos actualizados.',
  'BUSINESS SETTINGS WRITE': 'Gestionar perfil del negocio',
  'Review the financial entries behind wallet movements.': 'Revisa los asientos financieros de los movimientos de billetera.',
  'A traceable history of important administrative activity.': 'Un historial rastreable de la actividad administrativa importante.',
  'Updates about transfers, wallet funding and account activity.': 'Novedades sobre transferencias, fondos de billeteras y actividad de la cuenta.',
  'Manage your JT Transfer workspace.': 'Gestiona tu espacio de trabajo de JT Transfer.',
  'Some workspace information could not be loaded.': 'No se pudo cargar parte de la información del espacio de trabajo.',
  'Try again': 'Reintentar',
  'Updating workspace data…': 'Actualizando los datos del espacio de trabajo…',
  'Loading workspace data': 'Cargando los datos del espacio de trabajo',
  'Preparing your workspace…': 'Preparando tu espacio de trabajo…',
  'Financial records are traceable and access-controlled.': 'Los registros financieros son rastreables y tienen acceso controlado.',
  'Authorized users only': 'Solo usuarios autorizados',
  'Every transfer.': 'Cada transferencia.',
  'Every movement.': 'Cada movimiento.',
  'Clearly accounted for.': 'Con cuentas claras.',
  'Secure workspace for transfer operations, agent wallet management and financial review.': 'Espacio seguro para operaciones de transferencia, gestión de billeteras de agentes y revisión financiera.',
  'Access controlled': 'Acceso controlado',
  'Activity traceable': 'Actividad rastreable',
  'AUTHORIZED WORKSPACE': 'ESPACIO AUTORIZADO',
  'Welcome back.': 'Te damos la bienvenida.',
  'Sign in to manage transfers, agent wallets and financial records.': 'Inicia sesión para gestionar transferencias, billeteras de agentes y registros financieros.',
  'Email address': 'Correo electrónico',
  'Password': 'Contraseña',
  'Enter your password': 'Introduce tu contraseña',
  'Signing in…': 'Iniciando sesión…',
  'Sign in securely': 'Iniciar sesión de forma segura',
  'Sign in': 'Iniciar sesión',
  'Forgot password?': '¿Olvidaste tu contraseña?',
  'ACCOUNT RECOVERY': 'RECUPERACIÓN DE CUENTA',
  'Reset password.': 'Restablecer contraseña.',
  'Enter your account email. Reset instructions will be sent for active or pending accounts.': 'Introduce el correo de tu cuenta. Las instrucciones se enviarán para cuentas activas o pendientes.',
  'Enter your account email. Reset instructions will be sent if the account is active.': 'Introduce el correo de tu cuenta. Si está activa, recibirás instrucciones para restablecer la contraseña.',
  'Requesting…': 'Solicitando…',
  'Send reset instructions': 'Enviar instrucciones',
  'Back to sign in': 'Volver al inicio de sesión',
  'Choose a new password.': 'Elige una nueva contraseña.',
  'Enter the reset token delivered to you and a new password.': 'Introduce el código de restablecimiento que recibiste y una nueva contraseña.',
  'Reset token': 'Código de restablecimiento',
  'New password': 'Nueva contraseña',
  'Resetting…': 'Restableciendo…',
  'Reset password': 'Restablecer contraseña',
  'Protected access · Authorized users only': 'Acceso protegido · Solo usuarios autorizados',
  'Remittance operations with accountability.': 'Operaciones de envío de dinero con transparencia.',
  'This page is using an insecure HTTP connection. Sign-in and API requests are disabled so credentials are not sent over the network. Open this site using trusted HTTPS, or use localhost on this computer.': 'Esta página usa una conexión HTTP no segura. El inicio de sesión y las solicitudes a la API están desactivados para evitar el envío de credenciales. Abre el sitio con HTTPS de confianza o usa localhost en este equipo.',
  'Your session expired. Please sign in again.': 'Tu sesión ha caducado. Inicia sesión de nuevo.',
  'Password changed. Please sign in again.': 'La contraseña cambió. Inicia sesión de nuevo.',
  'Changes saved successfully.': 'Cambios guardados correctamente.',
  'Super Administrator': 'Superadministrador',
  'Administrator': 'Administrador',
  'Agent': 'Agente',
  'Customer': 'Cliente',
  'Total transfers': 'Transferencias totales',
  'Visible transfer records': 'Registros de transferencias visibles',
  'Awaiting action': 'Pendientes de acción',
  'Requests pending review': 'Solicitudes pendientes de revisión',
  'Completed payouts': 'Desembolsos completados',
  'Successfully marked paid': 'Marcados como pagados',
  'Active agents': 'Agentes activos',
  'Active team accounts': 'Cuentas activas del equipo',
  'Assigned transfers': 'Transferencias asignadas',
  'Transfers visible to you': 'Transferencias visibles para ti',
  'Awaiting payout': 'Pendientes de desembolso',
  'Ready for recipient checks': 'Listas para verificar al destinatario',
  'Funding to review': 'Fondos por revisar',
  'Confirm or dispute accurately': 'Confirma o disputa con precisión',
  'My transfers': 'Mis transferencias',
  'Your transfer history': 'Tu historial de transferencias',
  'In progress': 'En curso',
  'Requests being processed': 'Solicitudes en proceso',
  'Completed': 'Completadas',
  'Transfers marked paid': 'Transferencias marcadas como pagadas',
  'Account updates': 'Novedades de la cuenta',
  'YOUR OPERATIONS AT A GLANCE': 'TUS OPERACIONES DE UN VISTAZO',
  'Clarity across every transaction.': 'Claridad en cada transacción.',
  'Your wallet. Your transfers. One view.': 'Tu billetera. Tus transferencias. En una sola vista.',
  'Your transfers, all in one place.': 'Todas tus transferencias en un solo lugar.',
  'Monitor activity, oversee agent balances and keep every movement accountable.': 'Supervisa la actividad y los saldos de agentes, y mantén cada movimiento bajo control.',
  'Stay on top of assigned transfers, wallet funding and payout records.': 'Controla las transferencias asignadas, los fondos de billetera y los desembolsos.',
  'Create a transfer request and follow its progress from approval to payout.': 'Crea una solicitud de transferencia y sigue su progreso hasta el desembolso.',
  'Tracked': 'Registrado',
  'Secure': 'Seguro',
  'Recent transfers': 'Transferencias recientes',
  'Latest activity across your workspace': 'Actividad reciente de tu espacio de trabajo',
  'View all': 'Ver todas',
  'Quick actions': 'Acciones rápidas',
  'Common tasks for your role': 'Tareas frecuentes de tu rol',
  'Create transfer': 'Crear transferencia',
  'Record a new transfer': 'Registrar una nueva transferencia',
  'Record funding': 'Registrar fondos',
  'Log agent wallet funding': 'Registrar fondos de una billetera de agente',
  'Manage team': 'Gestionar equipo',
  'Accounts and access': 'Cuentas y accesos',
  'Review funding': 'Revisar fondos',
  'Confirm or dispute pending funds': 'Confirmar o disputar fondos pendientes',
  'View assigned transfers': 'Ver transferencias asignadas',
  'Check recipient details before payout': 'Verificar los datos del destinatario antes del desembolso',
  'Request a transfer': 'Solicitar una transferencia',
  'Submit a new transfer request': 'Enviar una nueva solicitud de transferencia',
  'Agent wallet overview': 'Resumen de billeteras de agentes',
  'User wallet overview': 'Resumen de billeteras de usuarios',
  'Manage and audit every user wallet across EUR, GBP and GMD.': 'Gestiona y audita las billeteras de todos los usuarios en EUR, GBP y GMD.',
  'USER POOL': 'FONDOS DE USUARIOS',
  'Adjust funds': 'Ajustar fondos',
  'Reduce funds': 'Reducir fondos',
  'Available and reserved balances by currency': 'Saldos disponibles y reservados por moneda',
  'View wallets': 'Ver billeteras',
  'Wallet balances are currently unavailable. Use the workspace retry action above to try again.': 'Los saldos de billetera no están disponibles. Usa el botón para reintentar del espacio de trabajo.',
  'Could not refresh balances. Showing the last loaded values.': 'No se pudieron actualizar los saldos. Se muestran los últimos valores cargados.',
  'Available': 'Disponible',
  'Reserved': 'Reservado',
  'AGENT POOL': 'FONDOS DE AGENTES',
  'REFERENCE': 'REFERENCIA',
  'RECIPIENT': 'DESTINATARIO',
  'PAYOUT': 'DESEMBOLSO',
  'STATUS': 'ESTADO',
  'CREATED': 'CREADA',
  'SENDER / RECIPIENT': 'REMITENTE / DESTINATARIO',
  'TRANSFER AMOUNT': 'IMPORTE DE TRANSFERENCIA',
  'PAYOUT AMOUNT': 'IMPORTE DEL DESEMBOLSO',
  'DATE': 'FECHA',
  'ACTIONS': 'ACCIONES',
  'TEAM MEMBER': 'MIEMBRO DEL EQUIPO',
  'ROLE': 'ROL',
  'JOINED': 'ALTA',
  'ACCESS': 'ACCESO',
  'CURRENCY PAIR': 'PAR DE MONEDAS',
  'RATE': 'TIPO',
  'SOURCE': 'ORIGEN',
  'EFFECTIVE DATE': 'FECHA DE VIGENCIA',
  'TRANSACTION': 'TRANSACCIÓN',
  'ACCOUNT': 'CUENTA',
  'CURRENCY': 'MONEDA',
  'DEBIT': 'DÉBITO',
  'CREDIT': 'CRÉDITO',
  'EVENT': 'EVENTO',
  'ACTOR': 'AUTOR',
  'RESOURCE': 'RECURSO',
  'REASON / DETAILS': 'MOTIVO / DETALLES',
  'PAID DATE': 'FECHA DE PAGO',
  'RECEIPT': 'RECIBO',
  'Search all transfers by reference, recipient or phone…': 'Buscar transferencias por referencia, destinatario o teléfono…',
  'Search by reference, sender, recipient or phone…': 'Buscar por referencia, remitente, destinatario o teléfono…',
  'Filter visible receipts…': 'Filtrar recibos visibles…',
  'Download period': 'Periodo de descarga',
  'Statement period': 'Periodo del extracto',
  'All records': 'Todos los registros',
  'Today': 'Hoy',
  'Yesterday': 'Ayer',
  'Last 7 days': 'Últimos 7 días',
  'Last 30 days': 'Últimos 30 días',
  'This week': 'Esta semana',
  'Last week': 'La semana pasada',
  'This month': 'Este mes',
  'Last month': 'El mes pasado',
  'This year': 'Este año',
  'Last year': 'El año pasado',
  'Custom range': 'Periodo personalizado',
  'Since last confirmed admin funding': 'Desde el último ingreso confirmado por el administrador',
  'Download matching records (CSV)': 'Descargar registros coincidentes (CSV)',
  'Download matching receipts (ZIP)': 'Descargar recibos coincidentes (ZIP)',
  'Download statement (CSV)': 'Descargar extracto (CSV)',
  'Statements include confirmed deposits, wallet adjustments, transfer reservations, released funds and payouts. The running balance excludes money already paid out.': 'Los extractos incluyen ingresos confirmados, ajustes de billetera, fondos reservados para transferencias, fondos liberados y pagos. El saldo corriente excluye el dinero ya pagado.',
  'Status': 'Estado',
  'All statuses': 'Todos los estados',
  'From': 'Desde',
  'To': 'Hasta',
  'Sort by': 'Ordenar por',
  'Newest first': 'Más recientes',
  'Oldest first': 'Más antiguos',
  'Reference A–Z': 'Referencia A–Z',
  'Highest sent amount': 'Mayor importe enviado',
  'Highest payout amount': 'Mayor importe de pago',
  'Download filtered CSV': 'Descargar CSV filtrado',
  'Download receipt bundle': 'Descargar paquete de recibos',
  'Preparing file…': 'Preparando archivo…',
  'CSV includes all matching records across every page and per-currency totals. Download individual PDFs or a ZIP of all eligible receipts.': 'El CSV incluye todos los registros coincidentes de todas las páginas y los totales por moneda. Descarga los PDF individuales o un ZIP con todos los recibos válidos.',
  'No matching transfers': 'No hay transferencias coincidentes',
  'Try changing the filters or date range.': 'Prueba a cambiar los filtros o el intervalo de fechas.',
  'Try another search or create a new transfer.': 'Prueba otra búsqueda o crea una transferencia.',
  'No transfers yet': 'Todavía no hay transferencias',
  'New transfer records will appear here.': 'Aquí aparecerán los nuevos registros de transferencias.',
  'Your wallet balances': 'Saldos de tu billetera',
  'Available funds are separate from reserved funds and pending deposits.': 'Los fondos disponibles son distintos de los reservados y de los depósitos pendientes.',
  'No agent wallets found': 'No se encontraron billeteras de agentes',
  'Agent wallets appear here after an agent account is created.': 'Las billeteras aparecerán aquí cuando se cree una cuenta de agente.',
  'Adjust balance': 'Ajustar saldo',
  'AVAILABLE BALANCE': 'SALDO DISPONIBLE',
  'Paid out': 'Desembolsado',
  'Pending funding': 'Fondos pendientes',
  'Wallet funding records': 'Registros de fondos de billetera',
  'Funding is pending until the receiving agent confirms it. Pending amounts are not spendable.': 'Los fondos quedan pendientes hasta que el agente receptor los confirme. Los importes pendientes no se pueden gastar.',
  'Agent funding remains pending until the receiving agent confirms it. To credit your own administrator wallet, use the audited wallet adjustment.': 'Los fondos para agentes quedan pendientes hasta que el agente receptor los confirme. Para acreditar tu propia billetera de administrador, usa el ajuste auditado de billetera.',
  'Add funds to my wallet': 'Añadir fondos a mi billetera',
  'Add funds to my administrator wallet': 'Añadir fondos a mi billetera de administrador',
  'Credit your available balance. This is recorded as an audited wallet adjustment and requires a reason.': 'Acredita tu saldo disponible. Se registra como un ajuste auditado de billetera y requiere un motivo.',
  'Add funds': 'Añadir fondos',
  'No funding records': 'No hay registros de fondos',
  'Funding records will appear here when created.': 'Aquí aparecerán los registros de fondos cuando se creen.',
  'Your wallet': 'Tu billetera',
  'Your completed payouts': 'Tus desembolsos completados',
  'Only transfers with a recorded payout appear in this register.': 'Este registro solo incluye transferencias con un desembolso registrado.',
  'AGENT': 'AGENTE',
  'No completed payouts': 'No hay desembolsos completados',
  'Completed payouts will be listed here.': 'Aquí aparecerán los desembolsos completados.',
  'Team members': 'Miembros del equipo',
  'Manage team accounts, role access and administrator permissions.': 'Gestiona las cuentas del equipo, los roles y los permisos de administrador.',
  'Pending member activation': 'Activación de miembros pendientes',
  'Review and manage accounts waiting for the member to change the initial password. Administrators cannot approve these accounts.': 'Revisa y gestiona las cuentas que esperan a que el miembro cambie la contraseña inicial. Los administradores no pueden aprobar estas cuentas.',
  'Pending Approval': 'Pendiente de aprobación',
  'INVITATION': 'INVITACIÓN',
  'MEMBER': 'MIEMBRO',
  'No pending members': 'No hay miembros pendientes',
  'New accounts awaiting activation will appear here.': 'Aquí aparecerán las cuentas que esperan activación.',
  'All team accounts': 'Todas las cuentas del equipo',
  'Edit pending member': 'Editar miembro pendiente',
  'Cancel pending member': 'Cancelar miembro pendiente',
  'Reason for change': 'Motivo del cambio',
  'Only pending accounts can be edited. Passwords and account roles are not changed here.': 'Solo se pueden editar las cuentas pendientes. Aquí no se cambian las contraseñas ni los roles.',
  'Only pending accounts can be edited. Passwords and account roles are not changed here. Changing the email on an unaccepted invitation invalidates its old link; resend it afterward.': 'Solo se pueden editar las cuentas pendientes. Aquí no se cambian las contraseñas ni los roles. Al cambiar el correo de una invitación no aceptada, se invalida el enlace anterior; vuelve a enviarla después.',
  'Initial password must be at least 7 characters and include a letter.': 'La contraseña inicial debe tener al menos 7 caracteres e incluir una letra.',
  'At least 7 characters': 'Al menos 7 caracteres',
  'Invitation resent.': 'Invitación reenviada.',
  'Pending member updated.': 'Miembro pendiente actualizado.',
  'Email updated; resend invitation.': 'Correo actualizado; vuelve a enviar la invitación.',
  'Pending member cancelled.': 'Miembro pendiente cancelado.',
  'Member approved.': 'Miembro aprobado.',
  'Account status updated.': 'Estado de la cuenta actualizado.',
  'Save member details': 'Guardar datos del miembro',
  'No team accounts': 'No hay cuentas de equipo',
  'Create an agent or administrator account to get started.': 'Crea una cuenta de agente o administrador para empezar.',
  'Exchange rate history': 'Historial de tipos de cambio',
  'Configured rates are applied to new transfers. Existing transfers retain their recorded pricing.': 'Los tipos configurados se aplican a nuevas transferencias. Las existentes conservan el tipo registrado.',
  'No exchange rates configured': 'No hay tipos de cambio configurados',
  'Add rates before creating transfers that require currency conversion.': 'Añade tipos antes de crear transferencias que requieran conversión de moneda.',
  'Manual': 'Manual',
  'Immutable ledger entries': 'Asientos contables inmutables',
  'Every entry records a debit or credit. Ledger records cannot be edited or deleted.': 'Cada asiento registra un débito o un crédito. Los asientos no se pueden editar ni eliminar.',
  'Append-only records': 'Registros de solo anexado',
  'No ledger entries': 'No hay asientos contables',
  'Financial movements will appear here after they are posted.': 'Aquí aparecerán los movimientos financieros cuando se registren.',
  'Audit trail': 'Registro de auditoría',
  'Administrative and financial actions recorded for accountability.': 'Acciones administrativas y financieras registradas para garantizar la responsabilidad.',
  'Traceable history': 'Historial rastreable',
  'No audit activity': 'No hay actividad de auditoría',
  'Recorded actions will appear here.': 'Aquí aparecerán las acciones registradas.',
  'Recent notifications': 'Notificaciones recientes',
  'Important updates related to your transfers and wallet activity.': 'Novedades importantes sobre tus transferencias y la actividad de tu billetera.',
  'Mark read': 'Marcar como leída',
  "You're all caught up": 'Estás al día',
  'New notifications will appear here.': 'Aquí aparecerán las nuevas notificaciones.',
  'Password and session security': 'Seguridad de contraseña y sesión',
  'Changing your password revokes all existing sessions.': 'Al cambiar la contraseña se revocan todas las sesiones existentes.',
  'Profile details': 'Datos del perfil',
  'Update the name displayed in your workspace.': 'Actualiza el nombre que se muestra en tu espacio de trabajo.',
  'Update the name and phone number shown for your account.': 'Actualiza el nombre y el número de teléfono asociados a tu cuenta.',
  'Display name': 'Nombre visible',
  'Save profile name': 'Guardar nombre del perfil',
  'Your profile name was updated.': 'Se actualizó el nombre de tu perfil.',
  'Your profile details were updated.': 'Se actualizaron los datos de tu perfil.',
  'Provide a name of 1–100 characters.': 'Introduce un nombre de entre 1 y 100 caracteres.',
  'Current password': 'Contraseña actual',
  'Confirm new password': 'Confirmar nueva contraseña',
  'Changing…': 'Cambiando…',
  'Change password and sign out': 'Cambiar contraseña y cerrar sesión',
  'New password values do not match.': 'Las contraseñas nuevas no coinciden.',
  'Create a transfer': 'Crear una transferencia',
  'Record agent funding': 'Registrar fondos de agente',
  'Assign recipient-side agent': 'Asignar agente receptor',
  'Confirm recipient payout': 'Confirmar desembolso al destinatario',
  'Add team member': 'Añadir miembro del equipo',
  'Create member': 'Crear miembro',
  'Confirm initial password': 'Confirmar contraseña inicial',
  'Initial passwords do not match.': 'Las contraseñas iniciales no coinciden.',
  'Activate your account': 'Activa tu cuenta',
  'Sign in with the email and initial password provided by your administrator, then change your password. Changing the password activates this account and unlocks the workspace.': 'Inicia sesión con el correo y la contraseña inicial proporcionados por el administrador y cambia la contraseña. Al cambiarla, la cuenta se activa y se habilita el espacio de trabajo.',
  'Approve member': 'Aprobar miembro',
  'Disable member': 'Deshabilitar miembro',
  'Invitation pending': 'Invitación pendiente',
  'Invitation Pending': 'Invitación pendiente',
  'Add exchange rate': 'Añadir tipo de cambio',
  'Update exchange rate status': 'Actualizar estado del tipo de cambio',
  'Dispute wallet funding': 'Disputar fondos de billetera',
  'Resolve funding dispute': 'Resolver disputa de fondos',
  'Cancel funding': 'Cancelar fondos',
  'Record wallet adjustment': 'Registrar ajuste de billetera',
  'Update account status': 'Actualizar estado de la cuenta',
  'Administrator permissions': 'Permisos de administrador',
  'Transfer actions': 'Acciones de transferencia',
  'Reject transfer': 'Rechazar transferencia',
  'Update': 'Actualizar',
  'Enter the transfer details carefully. The request will require approval.': 'Introduce cuidadosamente los datos de la transferencia. La solicitud requerirá aprobación.',
  'Record funds already placed with an agent. The agent must confirm receipt before the wallet is credited.': 'Registra los fondos entregados a un agente. El agente debe confirmar la recepción antes de acreditar la billetera.',
  'Assignment reserves the payout amount from the selected agent wallet.': 'La asignación reserva el importe del desembolso en la billetera del agente seleccionado.',
  'Only record payout after physically checking the recipient details against the live transfer.': 'Registra el desembolso solo después de comprobar físicamente los datos del destinatario en la transferencia activa.',
  'Adjustments are permanent financial records and require a clear reason.': 'Los ajustes son registros financieros permanentes y requieren un motivo claro.',
  'Select': 'Seleccionar',
  'Select reason': 'Seleccionar motivo',
  'Explain why this action is necessary…': 'Explica por qué es necesaria esta acción…',
  'SENDER DETAILS': 'DATOS DEL REMITENTE',
  'RECIPIENT DETAILS': 'DATOS DEL DESTINATARIO',
  'Sender name': 'Nombre del remitente',
  'Sender phone': 'Teléfono del remitente',
  'Recipient full name': 'Nombre completo del destinatario',
  'Recipient phone': 'Teléfono del destinatario',
  'Full name': 'Nombre completo',
  'Full legal name': 'Nombre legal completo',
  'Amount sent': 'Importe enviado',
  'Sender-side agent (optional)': 'Agente del remitente (opcional)',
  'Pricing override': 'Anulación del precio',
  'Optional · permission required': 'Opcional · requiere permiso',
  'Override exchange rate': 'Anular tipo de cambio',
  'Leave blank to use configured rate': 'Déjalo vacío para usar el tipo configurado',
  'Override payout amount': 'Anular importe del desembolso',
  'Required with rate override': 'Obligatorio al anular el tipo',
  'Override reason': 'Motivo de la anulación',
  'Explain the pricing override': 'Explica el cambio de precio',
  'Transfer requests begin as pending approval. No wallet funds are moved at this stage.': 'Las solicitudes comienzan pendientes de aprobación. En esta etapa no se mueven fondos de la billetera.',
  'Funding amount': 'Importe de los fondos',
  'Note (optional)': 'Nota (opcional)',
  'Reference or internal note': 'Referencia o nota interna',
  'This creates a pending record only. The agent must confirm or dispute it before any wallet credit occurs.': 'Esto solo crea un registro pendiente. El agente debe confirmarlo o disputarlo antes de acreditar la billetera.',
  'Active recipient agent': 'Agente receptor activo',
  'will be reserved from the selected agent\'s available wallet balance.': 'se reservarán del saldo disponible de la billetera del agente seleccionado.',
  'TRANSFER REFERENCE': 'REFERENCIA DE LA TRANSFERENCIA',
  'AMOUNT TO PAY': 'IMPORTE A PAGAR',
  'Recipient name on approved transfer': 'Nombre del destinatario en la transferencia aprobada',
  'Recipient phone on approved transfer': 'Teléfono del destinatario en la transferencia aprobada',
  'Payout note (optional)': 'Nota del desembolso (opcional)',
  'Optional note': 'Nota opcional',
  "I physically checked the recipient's name and phone against the live approved transfer. The details match exactly.": 'He comprobado físicamente el nombre y teléfono del destinatario en la transferencia aprobada activa. Los datos coinciden exactamente.',
  'A receipt is a reference record, not authorization to pay. Only proceed after verifying the live transfer in JT Transfer.': 'El recibo es un comprobante de referencia, no una autorización de pago. Continúa solo después de verificar la transferencia activa en JT Transfer.',
  'Team member name': 'Nombre del miembro del equipo',
  'Phone number': 'Número de teléfono',
  'Account role': 'Rol de la cuenta',
  'Temporary password': 'Contraseña temporal',
  '7+ characters and at least one letter': '7 o más caracteres y al menos una letra',
  'Use at least 7 characters and include an uppercase or lowercase letter.': 'Usa al menos 7 caracteres e incluye una letra mayúscula o minúscula.',
  'Temporary password must be at least 7 characters, include at least one letter, and not exceed 72 UTF-8 bytes.': 'La contraseña temporal debe tener al menos 7 caracteres, incluir al menos una letra y no superar los 72 bytes UTF-8.',
  'Share temporary credentials through an approved secure channel. Ask users to change this password from Account Security after signing in.': 'Comparte las credenciales temporales por un canal seguro aprobado. Pide a los usuarios que cambien esta contraseña desde Seguridad de la cuenta después de iniciar sesión.',
  'Rate status': 'Estado del tipo',
  'Base currency': 'Moneda base',
  'Quote currency': 'Moneda de cotización',
  'Exchange rate': 'Tipo de cambio',
  'Internal note': 'Nota interna',
  'Optional context for this rate': 'Contexto opcional para este tipo',
  'New rates apply to future transfers only. Existing transfer pricing remains unchanged.': 'Los nuevos tipos solo se aplican a futuras transferencias. El precio de las existentes no cambia.',
  'Disputed funding remains uncredited and unavailable to spend.': 'Los fondos disputados no se acreditan y no están disponibles para gastar.',
  'Resolution': 'Resolución',
  'Reopen for agent confirmation': 'Reabrir para confirmación del agente',
  'Cancel this funding record': 'Cancelar este registro de fondos',
  'Direction': 'Dirección',
  'Credit available balance': 'Acreditar saldo disponible',
  'Debit available balance': 'Debitar saldo disponible',
  'This creates permanent ledger entries. It does not edit or delete previous financial records.': 'Esto crea asientos contables permanentes. No modifica ni elimina registros financieros anteriores.',
  'Account status': 'Estado de la cuenta',
  'Permissions for': 'Permisos para',
  "Only grant the minimum access required for this administrator's responsibilities.": 'Concede solo el acceso mínimo necesario para las responsabilidades de este administrador.',
  'Rejection is recorded with your reason and cannot be silently reversed.': 'El rechazo queda registrado con tu motivo y no se puede revertir sin dejar constancia.',
  'Action': 'Acción',
  'Release hold': 'Liberar retención',
  'Place on hold': 'Poner en retención',
  'Cancel transfer': 'Cancelar transferencia',
  'Cancellation is unavailable after processing or payout. Any existing reservation will be released by the backend when eligible.': 'No se puede cancelar después del procesamiento o desembolso. El sistema liberará cualquier reserva cuando corresponda.',
  'Cancel': 'Cancelar',
  'Saving…': 'Guardando…',
  'Confirm payout': 'Confirmar desembolso',
  'Submit transfer': 'Enviar transferencia',
  'Create pending funding': 'Crear fondos pendientes',
  'Save changes': 'Guardar cambios',
  'Reject with reason': 'Rechazar con motivo',
  'Assign or reassign': 'Asignar o reasignar',
  'Accept transfer': 'Aceptar transferencia',
  'Record payout': 'Registrar desembolso',
  'Download receipt': 'Descargar recibo',
  'More actions': 'Más acciones',
  'Confirm funding': 'Confirmar fondos',
  'Dispute funding': 'Disputar fondos',
  'Resolve dispute': 'Resolver disputa',
  'Change account status': 'Cambiar estado de la cuenta',
  'Manage permissions': 'Gestionar permisos',
  'Change rate status': 'Cambiar estado del tipo',
  'No phone provided': 'Sin teléfono',
  'Pending approval': 'Pendiente de aprobación',
  'Pending confirmation': 'Pendiente de confirmación',
  'On hold': 'En retención',
  'Super Admin': 'Superadministrador',
  'Invalid email or password.': 'Correo electrónico o contraseña no válidos.',
  'Email or password is incorrect.': 'El correo electrónico o la contraseña son incorrectos.',
  'A valid email and password (maximum 72 UTF-8 bytes) are required.': 'Se requiere un correo electrónico válido y una contraseña de hasta 72 bytes UTF-8.',
  'Password changed. Please log in again.': 'La contraseña cambió. Inicia sesión de nuevo.',
  'Password reset. Please log in again.': 'Contraseña restablecida. Inicia sesión de nuevo.',
  'If an active account exists for that email, password reset instructions will be sent.': 'Si existe una cuenta activa con ese correo, se enviarán instrucciones para restablecer la contraseña.',
  'If an active account exists, reset instructions have been sent.': 'Si existe una cuenta activa, se han enviado instrucciones para restablecer la contraseña.',
  'For your security, API requests require HTTPS. Use localhost for same-computer development, or open this site using trusted HTTPS.': 'Por tu seguridad, las solicitudes a la API requieren HTTPS. Usa localhost para desarrollo en este equipo o abre el sitio con HTTPS de confianza.',
  'The API request timed out. Refresh to confirm the latest data or transaction status before trying again.': 'La solicitud a la API agotó el tiempo de espera. Actualiza para confirmar los datos o el estado de la transacción antes de volver a intentarlo.',
  'Cannot reach the JT Transfer API. Check that the backend is running and reachable.': 'No se puede conectar con la API de JT Transfer. Comprueba que el backend esté en ejecución y accesible.',
  'The API returned a non-JSON server error. Check that the backend is running and the API proxy target is correct.': 'La API devolvió un error del servidor no JSON. Comprueba que el backend esté en ejecución y que el destino del proxy sea correcto.',
  'Your session has expired. Please sign in again.': 'Tu sesión ha caducado. Inicia sesión de nuevo.',
  'The API returned an unexpected response shape.': 'La API devolvió una respuesta con un formato inesperado.',
  'Please confirm that you physically checked the recipient details against the approved transfer.': 'Confirma que comprobaste físicamente los datos del destinatario con la transferencia aprobada.',
  'Current password is incorrect.': 'La contraseña actual es incorrecta.',
  'A valid reset token and new password are required.': 'Se requiere un código válido y una nueva contraseña.',
  'Reset token or password invalid': 'El código de restablecimiento o la contraseña no son válidos.',
  'Invalid email': 'Correo electrónico no válido',
  'Network request failed': 'Error en la solicitud de red',
  'Request failed': 'La solicitud falló',
  'Unknown': 'Desconocido',
  'ACTIVE': 'Activo',
  'PENDING': 'Pendiente',
  'INACTIVE': 'Inactivo',
  'APPROVED': 'Aprobado',
  'PAID': 'Pagado',
  'CONFIRMED': 'Confirmado',
  'PENDING ACTIVATION': 'Activación pendiente',
  'PENDING CONFIRMATION': 'Pendiente de confirmación',
  'ASSIGNED': 'Asignado',
  'PROCESSING': 'En proceso',
  'ON HOLD': 'En retención',
  'DISPUTED': 'En disputa',
  'REJECTED': 'Rechazado',
  'CANCELLED': 'Cancelado',
  'SUSPENDED': 'Suspendido',
  'DISABLED': 'Deshabilitado'
};

Object.assign(spanish, {
  'TEAM INVITATION': 'INVITACIÓN DEL EQUIPO',
  'Set up your account.': 'Configura tu cuenta.',
  'Choose a strong password to accept the invitation. After acceptance, use Account Security to activate the account and unlock the workspace.': 'Elige una contraseña segura para aceptar la invitación. Después de aceptarla, usa Seguridad de la cuenta para activar la cuenta y habilitar el espacio de trabajo.',
  'Accept invitation': 'Aceptar invitación',
  'Accepting invitation…': 'Aceptando invitación…',
  'Back to sign in': 'Volver al inicio de sesión',
  'Invitation accepted. Sign in with the password you chose, then activate the account from Account Security.': 'Invitación aceptada. Inicia sesión con la contraseña que elegiste y activa la cuenta desde Seguridad de la cuenta.',
  'Initial password': 'Contraseña inicial',
  'At least 12 characters': 'Al menos 12 caracteres',
  'Password must be at least 12 characters and no more than 72 UTF-8 bytes.': 'La contraseña debe tener al menos 12 caracteres y no más de 72 bytes UTF-8.',
  'Member created; awaiting self-activation.': 'Miembro creado; pendiente de autoactivación.',
  'The member signs in with this email and initial password, then changes the password to activate the account. Use at least 7 characters including a letter; maximum 72 UTF-8 bytes. An administrator can update the initial password until activation. Share it securely.': 'El miembro inicia sesión con este correo y contraseña inicial y cambia la contraseña para activar la cuenta. Usa al menos 7 caracteres, incluida una letra, y un máximo de 72 bytes UTF-8. Un administrador puede actualizar la contraseña inicial hasta la activación. Compártela de forma segura.',
  'Approve member': 'Aprobar miembro',
  'Cancel invitation': 'Cancelar invitación',
  'Disable member': 'Deshabilitar miembro',
  'Password must be no more than 72 UTF-8 bytes.': 'La contraseña no puede superar los 72 bytes UTF-8.',
  'Dismiss notification': 'Descartar notificación',
  'Approve': 'Aprobar',
  'Previous': 'Anterior',
  'Next': 'Siguiente',
  'Nothing to show yet': 'Todavía no hay datos',
  'Records will appear here when they become available.': 'Los registros aparecerán aquí cuando estén disponibles.',
  'Pending Approval': 'Pendiente de aprobación',
  'Pending Confirmation': 'Pendiente de confirmación',
  'On Hold': 'En retención',
  'Active': 'Activo',
  'Stale': 'Caducado',
  'Inactive': 'Inactivo',
  'Approved': 'Aprobado',
  'Paid': 'Pagado',
  'Confirmed': 'Confirmado',
  'Assigned': 'Asignado',
  'Processing': 'En proceso',
  'Disputed': 'En disputa',
  'Rejected': 'Rechazado',
  'Cancelled': 'Cancelado',
  'Suspended': 'Suspendido',
  'Disabled': 'Deshabilitado',
  'Wallet funding awaiting confirmation': 'Fondos de billetera pendientes de confirmación',
  'Agent confirmed wallet funding': 'El agente confirmó los fondos de la billetera',
  'Agent disputed wallet funding': 'El agente disputó los fondos de la billetera',
  'Wallet funding requires confirmation again': 'Los fondos de la billetera requieren otra confirmación',
  'Funding dispute reviewed': 'Disputa de fondos revisada',
  'Wallet funding cancelled': 'Fondos de billetera cancelados',
  'Transfer approved': 'Transferencia aprobada',
  'Transfer rejected': 'Transferencia rechazada',
  'New transfer assigned': 'Nueva transferencia asignada',
  'Transfer paid': 'Transferencia pagada',
  'USERS READ': 'Consultar usuarios',
  'USERS WRITE': 'Gestionar usuarios',
  'WALLETS READ': 'Consultar billeteras',
  'WALLETS FUND': 'Registrar fondos',
  'WALLETS ADJUST': 'Ajustar billeteras',
  'TRANSFERS READ': 'Consultar transferencias',
  'TRANSFERS CREATE': 'Crear transferencias',
  'TRANSFERS APPROVE': 'Aprobar transferencias',
  'TRANSFERS ASSIGN': 'Asignar transferencias',
  'TRANSFERS OVERRIDE PRICING': 'Anular precios',
  'TRANSFERS CANCEL': 'Cancelar transferencias',
  'LEDGER READ': 'Consultar libro contable',
  'AUDIT READ': 'Consultar auditoría',
  'RATES READ': 'Consultar tipos de cambio',
  'RATES WRITE': 'Gestionar tipos de cambio',
  'BUSINESS PROFILE UPDATED': 'Perfil del negocio actualizado',
  'AUTH LOGIN': 'Inicio de sesión',
  'AUTH LOGOUT': 'Cierre de sesión',
  'AUTH REFRESH': 'Renovación de sesión',
  'AUTH PASSWORD CHANGED': 'Contraseña cambiada',
  'AUTH PASSWORD RESET COMPLETED': 'Contraseña restablecida',
  'CUSTOMER REGISTERED': 'Cliente registrado',
  'TRANSFER APPROVED': 'Transferencia aprobada',
  'TRANSFER REJECTED': 'Transferencia rechazada',
  'TRANSFER ASSIGNED': 'Transferencia asignada',
  'TRANSFER CANCELLED': 'Transferencia cancelada',
  'TRANSFER PAID': 'Transferencia pagada',
  'WALLET FUNDING CONFIRMED': 'Fondos de billetera confirmados',
  'WALLET FUNDING DISPUTED': 'Fondos de billetera disputados',
  'WALLET FUNDING CANCELLED': 'Fondos de billetera cancelados',
  'Wallet': 'Billetera',
  'EUR wallet': 'Billetera EUR',
  'GBP wallet': 'Billetera GBP',
  'GMD wallet': 'Billetera GMD',
  'Language': 'Idioma',
  'You': 'Tú',
  'Currency': 'Moneda',
  'Reason': 'Motivo',
  'Password reset successfully.': 'Contraseña restablecida correctamente.',
  'An unexpected server error occurred.': 'Se produjo un error inesperado del servidor.',
  'A record with this unique value already exists.': 'Ya existe un registro con este valor único.',
  'The submitted data is invalid.': 'Los datos enviados no son válidos.',
  'Invalid or expired access token.': 'El token de acceso no es válido o ha caducado.',
  'This account is suspended. Contact your system administrator.': 'Esta cuenta está suspendida. Contacta con el administrador del sistema.',
  'This account is disabled. Contact your system administrator.': 'Esta cuenta está deshabilitada. Contacta con el administrador del sistema.',
  'Request body contains invalid JSON.': 'El cuerpo de la solicitud contiene JSON no válido.',
  'This origin is not allowed.': 'Este origen no está permitido.',
  'The account is no longer active.': 'La cuenta ya no está activa.',
  'Agent has insufficient available balance.': 'El agente no tiene saldo disponible suficiente.',
  'Transfer not found.': 'No se encontró la transferencia.',
  'You cannot view this transfer.': 'No puedes ver esta transferencia.',
  'You are not allowed to download this receipt.': 'No tienes permiso para descargar este recibo.',
  'A receipt becomes available after approval.': 'El recibo estará disponible después de la aprobación.',
  'A receipt becomes available after the transfer is approved.': 'El recibo estará disponible cuando se apruebe la transferencia.',
  'Transfer is not awaiting approval.': 'La transferencia no está pendiente de aprobación.',
  'Funding is not awaiting your confirmation.': 'Los fondos no están pendientes de tu confirmación.',
  'Provide a dispute reason between 5 and 500 characters.': 'Indica un motivo de disputa de entre 5 y 500 caracteres.',
  'Confirm that the recipient details have been checked against the transfer before payout.': 'Confirma que verificaste los datos del destinatario en la transferencia antes del desembolso.',
  'Enter the recipient name and phone exactly as shown on the transfer.': 'Introduce el nombre y teléfono del destinatario exactamente como aparecen en la transferencia.',
  'The entered recipient details do not match this transfer. Payout was not recorded.': 'Los datos del destinatario no coinciden con esta transferencia. No se registró el desembolso.',
  'A unique Idempotency-Key (maximum 120 characters) is required for every payout.': 'Cada desembolso requiere una clave de idempotencia única (máximo 120 caracteres).',
  'Invalid transfer ID.': 'El identificador de transferencia no es válido.',
  'The resulting reserved balance would exceed the supported limit.': 'El saldo reservado resultante superaría el límite permitido.',
  'Request body must be a JSON object.': 'El cuerpo de la solicitud debe ser un objeto JSON.',
  'Backend API is unavailable. Check that it is running and JOMMA_API_PROXY_TARGET is correct.': 'La API del servidor no está disponible. Comprueba que esté en ejecución y que JOMMA_API_PROXY_TARGET sea correcto.',
  'ADMINISTRATOR PERMISSIONS': 'PERMISOS DE ADMINISTRADOR',
  'Available wallet balance': 'Saldo disponible de la billetera',
  'Pending approval': 'Pendiente de aprobación',
  'Not assigned': 'Sin asignar',
  'Not yet paid': 'Aún no pagado',
  'Not recorded': 'No registrado',
  'Not applicable': 'No aplicable',
  'System': 'Sistema',
  'AGENT WALLET AVAILABLE': 'Disponible en billetera del agente',
  'AGENT WALLET RESERVED': 'Reservado en billetera del agente',
  'AGENT WALLET PAID OUT': 'Desembolsado desde billetera del agente',
  'FUNDING CLEARING': 'Compensación de fondos',
  'TRANSFER RESERVATION': 'Reserva de transferencia',
  'RESERVATION RELEASE': 'Liberación de reserva',
  'CUSTOMER PAYOUT': 'Desembolso al cliente',
  'WALLET FUNDING': 'Fondos de billetera',
  'WALLET ADJUSTMENT': 'Ajuste de billetera',
  'IDEMPOTENCY CONFLICT': 'Conflicto de idempotencia'
});

const LanguageContext = createContext(null);
let activeLanguage = null;

// eslint-disable-next-line react-refresh/only-export-components
export function getLanguage() {
  try {
    const stored = window.localStorage.getItem(LANGUAGE_KEY);
    if (stored === 'en' || stored === 'es') return stored;
  } catch {
    // Browser storage may be unavailable; fall back to the browser preference.
  }
  if (activeLanguage === 'en' || activeLanguage === 'es') return activeLanguage;
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'en';
}

// eslint-disable-next-line react-refresh/only-export-components
export function getLocale() {
  return getLanguage() === 'es' ? 'es-ES' : 'en-GB';
}

// eslint-disable-next-line react-refresh/only-export-components
export function translate(text, language = getLanguage()) {
  const value = String(text ?? '');
  if (language !== 'es') return value;
  const trimmed = value.trim();
  const translated = spanish[trimmed];
  if (translated) return value.replace(trimmed, translated);

  let match = trimmed.match(/^(\d+) records$/);
  if (match) return `${match[1]} ${Number(match[1]) === 1 ? 'registro' : 'registros'}`;
  match = trimmed.match(/^Page (\d+) of (\d+)$/);
  if (match) return `Página ${match[1]} de ${match[2]}`;
  match = trimmed.match(/^Showing (\d+)–(\d+) of (\d+)$/);
  if (match) return `Mostrando ${match[1]}–${match[2]} de ${match[3]}`;
  match = trimmed.match(/^(\d+) disputed funding record\(s\)$/);
  if (match) return `${match[1]} ${Number(match[1]) === 1 ? 'registro de fondos disputado' : 'registros de fondos disputados'}`;
  match = trimmed.match(/^Request failed \((\d+)\)$/);
  if (match) return `La solicitud falló (${match[1]})`;
  match = trimmed.match(/^Select (.+)$/);
  if (match) return `Selecciona ${translate(match[1], language).toLowerCase()}`;
  match = trimmed.match(/^Reference ID: (.+)\.$/);
  if (match) return `ID de referencia: ${match[1]}.`;
  match = trimmed.match(/^Recorded by (.+)$/);
  if (match) return `Registrado por ${match[1]}`;
  match = trimmed.match(/^To (.+)$/);
  if (match) return `Para ${match[1]}`;
  match = trimmed.match(/^Rate (.+)$/);
  if (match) return `Tipo ${match[1]}`;
  match = trimmed.match(/^Good (morning|afternoon|evening), (.+)\.$/);
  if (match) return `${translate(`Good ${match[1]}`, language)}, ${match[2]}.`;
  match = trimmed.match(/^(.+) Reference ID: (.+)\. Check the backend API log at the time of this request\.$/);
  if (match) return `${translate(match[1], language)} ID de referencia: ${match[2]}. Consulta el registro de la API del servidor a la hora de esta solicitud.`;
  match = trimmed.match(/^The API returned a non-JSON server error \(HTTP (\d+)\)\. Check that the backend is running and the API proxy target is correct\.$/);
  if (match) return `La API devolvió un error del servidor no JSON (HTTP ${match[1]}). Comprueba que el backend esté en ejecución y que el destino del proxy sea correcto.`;
  match = trimmed.match(/^Funding ([A-Z0-9-]+) is awaiting your confirmation\.$/);
  if (match) return `Los fondos ${match[1]} esperan tu confirmación.`;
  match = trimmed.match(/^Funding ([A-Z0-9-]+) was confirmed by the agent\.$/);
  if (match) return `El agente confirmó los fondos ${match[1]}.`;
  match = trimmed.match(/^Funding ([A-Z0-9-]+) was disputed\. Reason: (.+)$/);
  if (match) return `Se disputaron los fondos ${match[1]}. Motivo: ${match[2]}`;
  match = trimmed.match(/^Funding ([A-Z0-9-]+) has been reopened for your review\.$/);
  if (match) return `Los fondos ${match[1]} se reabrieron para que los revises.`;
  match = trimmed.match(/^Funding ([A-Z0-9-]+) is ready for your confirmation again\.$/);
  if (match) return `Los fondos ${match[1]} están listos para que los confirmes de nuevo.`;
  match = trimmed.match(/^Funding ([A-Z0-9-]+) was cancelled(?: after dispute review)?\.$/);
  if (match) return `Los fondos ${match[1]} se cancelaron${trimmed.includes('after dispute review') ? ' tras revisar la disputa' : ''}.`;
  match = trimmed.match(/^Transfer ([A-Z0-9-]+) has been approved\.$/);
  if (match) return `La transferencia ${match[1]} ha sido aprobada.`;
  match = trimmed.match(/^Transfer ([A-Z0-9-]+) was rejected\. Reason: (.+)$/);
  if (match) return `La transferencia ${match[1]} fue rechazada. Motivo: ${match[2]}`;
  match = trimmed.match(/^Transfer ([A-Z0-9-]+) was rejected\.$/);
  if (match) return `La transferencia ${match[1]} fue rechazada.`;
  match = trimmed.match(/^Transfer ([A-Z0-9-]+) has been assigned to you\.$/);
  if (match) return `La transferencia ${match[1]} te ha sido asignada.`;
  match = trimmed.match(/^Transfer ([A-Z0-9-]+) has been marked as paid\.$/);
  if (match) return `La transferencia ${match[1]} se ha marcado como pagada.`;
  return value;
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(getLanguage);
  const setLanguage = useCallback((next) => {
    if (next !== 'en' && next !== 'es') return;
    activeLanguage = next;
    try {
      window.localStorage.setItem(LANGUAGE_KEY, next);
    } catch {
      // The current view still changes even if the preference cannot be persisted.
    }
    setLanguageState(next);
  }, []);
  const t = useCallback((text) => translate(text, language), [language]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = language === 'es' ? 'JT Transfer | Gestión de transferencias' : 'JT Transfer';
    const description = document.querySelector('meta[name="description"]');
    description?.setAttribute('content', language === 'es'
      ? 'Gestión de transferencias y billeteras de agentes de JT Transfer'
      : 'JT Transfer transfer and agent wallet management');
  }, [language]);

  const value = useMemo(() => ({ language, setLanguage, t }), [language, setLanguage, t]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useI18n() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error('useI18n must be used within LanguageProvider.');
  return value;
}

function localizeTree(node, t) {
  if (typeof node === 'string') {
    const trimmed = node.trim();
    return trimmed ? node.replace(trimmed, t(trimmed)) : node;
  }
  if (Array.isArray(node)) return Children.map(node, child => localizeTree(child, t));
  if (!isValidElement(node)) return node;

  const props = {};
  for (const name of ['aria-label', 'alt', 'placeholder', 'title']) {
    if (typeof node.props[name] === 'string') props[name] = t(node.props[name]);
  }
  const children = localizeTree(node.props.children, t);
  return cloneElement(node, props, children);
}

export function Localized({ children }) {
  const { t } = useI18n();
  return localizeTree(children, t);
}

export function LanguageToggle() {
  const { language, setLanguage, t } = useI18n();
  return (
    <div className="language-toggle" role="group" aria-label={t('Language')}>
      <button type="button" className={language === 'en' ? 'active' : ''} aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>English</button>
      <button type="button" className={language === 'es' ? 'active' : ''} aria-pressed={language === 'es'} onClick={() => setLanguage('es')}>Español</button>
    </div>
  );
}
