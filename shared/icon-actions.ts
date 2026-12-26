import type { PluginCommandArgument, PluginFormBlock, PluginUiBlock } from '@notegen/plugin-api'

type IconButton = { id: string; label: string; icon: string }
type CommandId = (name: string) => string

/** Keep the first action as the form's default for keyboard submission. */
export function iconSubmit(command: CommandId, primary: IconButton, ...secondary: IconButton[]) {
  const submitActions: PluginFormBlock['submitActions'] = [primary, ...secondary].map((button, index) => ({
    ...button, command: command(button.id), iconOnly: true, variant: index === 0 ? 'default' : 'secondary',
  }))
  return { command: command(primary.id), submitLabel: primary.label, submitActions }
}

export function iconAction(command: CommandId, button: IconButton, argument?: PluginCommandArgument): PluginUiBlock {
  return {
    type: 'toolbar', id: button.id, label: button.label,
    actions: [{ ...button, command: command(button.id), iconOnly: true, argument }],
  }
}
