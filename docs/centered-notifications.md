# Centered notifications

Move the shared notification viewport to the horizontal and vertical center on all screen sizes. Use the existing card, primary, secondary, and destructive theme tokens, rounded corners, and a soft shadow. Keep notifications dismissible, preserve actions and automatic dismissal, and avoid blocking the surrounding page. Long messages must wrap and scroll within the viewport. This applies to the main app through the shared Toaster.

Remove the separate static edition, generated files, build command and dedicated dependencies. Keep the main Next.js app and saved study records. Verify desktop and mobile notifications and TypeScript.

Deletion of the static source and output folders was blocked by automatic approval review. Static build registration and main-app offline-edition switches are removed.

Notification colors: standard notifications use a light green surface with dark green text. Errors and disallowed actions use the destructive variant with a light red surface and dark red text. Centering and dismissal remain unchanged.
