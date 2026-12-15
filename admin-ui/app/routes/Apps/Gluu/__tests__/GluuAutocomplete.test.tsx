import { render, screen, fireEvent, within } from '@testing-library/react'
import GluuAutocomplete from '../GluuAutocomplete'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import type { AutocompleteOption } from '../types/GluuAutocomplete.types'

let mockIsMobile = false
jest.mock('@mui/material/useMediaQuery', () => ({
  __esModule: true,
  default: () => mockIsMobile,
}))

afterEach(() => {
  mockIsMobile = false
})

const NAME = 'servers'
const LABEL = 'Servers'

const renderComponent = (props: Partial<Parameters<typeof GluuAutocomplete>[0]> = {}) => {
  const onChange = jest.fn()
  const utils = render(
    <AppTestWrapper>
      <GluuAutocomplete
        name={NAME}
        label={LABEL}
        value={props.value ?? []}
        options={props.options ?? []}
        onChange={props.onChange ?? onChange}
        {...props}
      />
    </AppTestWrapper>,
  )
  return { onChange: props.onChange ?? onChange, ...utils }
}

it('renders the label when not hidden', () => {
  renderComponent()
  expect(screen.getByText(/Servers/i)).toBeInTheDocument()
})

it('hides the label when hideLabel is set', () => {
  renderComponent({ hideLabel: true })
  expect(screen.queryByText(/Servers/i)).not.toBeInTheDocument()
})

it('renders selected values as tags using the option label', () => {
  const options: AutocompleteOption[] = [
    { value: 'dn-1', label: 'First Server' },
    { value: 'dn-2', label: 'Second Server' },
  ]
  renderComponent({ value: ['dn-1'], options })
  expect(screen.getByText('First Server')).toBeInTheDocument()
  expect(screen.queryByText('Second Server')).not.toBeInTheDocument()
})

it('falls back to the raw value when no matching option label exists', () => {
  renderComponent({ value: ['localhost:1636'], options: [] })
  expect(screen.getByText('localhost:1636')).toBeInTheDocument()
})

it('deduplicates repeated values so tags stay unique', () => {
  renderComponent({ value: ['ES512', 'ES512', 'RS256'], options: [] })
  expect(screen.getAllByTitle('ES512')).toHaveLength(1)
  expect(screen.getByTitle('RS256')).toBeInTheDocument()
})

it('calls onChange without the removed item when a tag is removed', () => {
  const onChange = jest.fn()
  renderComponent({ value: ['localhost:1636', 'localhost:1389'], options: [], onChange })
  const tag = screen.getByTitle('localhost:1636')
  fireEvent.click(within(tag).getByRole('button'))
  expect(onChange).toHaveBeenCalledWith(['localhost:1389'])
})

it('adds a typed value on Enter when allowCustom is set', () => {
  const onChange = jest.fn()
  renderComponent({ value: [], options: [], allowCustom: true, onChange })
  const input = screen.getByRole('combobox')
  fireEvent.change(input, { target: { value: 'localhost:1636' } })
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' })
  expect(onChange).toHaveBeenCalledWith(['localhost:1636'])
})

it('does not add custom values when allowCustom is not set', () => {
  const onChange = jest.fn()
  renderComponent({ value: [], options: [], onChange })
  const input = screen.getByRole('combobox')
  fireEvent.change(input, { target: { value: 'localhost:1636' } })
  fireEvent.keyDown(input, { key: 'Enter', code: 'Enter' })
  expect(onChange).not.toHaveBeenCalled()
})

it('renders the error message when showError is set', () => {
  renderComponent({ showError: true, errorMessage: 'This field is required' })
  expect(screen.getByText('This field is required')).toBeInTheDocument()
})

it('disables the input when disabled is set', () => {
  renderComponent({ disabled: true })
  expect(screen.getByRole('combobox')).toBeDisabled()
})

it('when disabled keeps selected values but hides the tag-remove and field-remove buttons', () => {
  const options: AutocompleteOption[] = [{ value: 'dn-1', label: 'First Server' }]
  renderComponent({ disabled: true, value: ['dn-1'], options, onRemoveField: jest.fn() })
  expect(screen.getByText('First Server')).toBeInTheDocument()
  expect(within(screen.getByTitle('First Server')).queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument()
})

it('in viewOnly hides the input, helper text, and every remove control but keeps selected values', () => {
  const options: AutocompleteOption[] = [{ value: 'dn-1', label: 'First Server' }]
  renderComponent({
    viewOnly: true,
    value: ['dn-1'],
    options,
    onRemoveField: jest.fn(),
    helperText: 'Pick some items',
  })
  expect(screen.getByText('First Server')).toBeInTheDocument()
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  expect(screen.queryByText('Pick some items')).not.toBeInTheDocument()
  expect(screen.queryAllByRole('button')).toHaveLength(0)
})

it('in viewOnly renders the label above a read-only pill box like other read-only fields', () => {
  const options: AutocompleteOption[] = [{ value: 'dn-1', label: 'First Server' }]
  const { container } = renderComponent({
    viewOnly: true,
    required: true,
    value: ['dn-1'],
    options,
  })
  const label = container.querySelector('label')
  expect(label).toHaveTextContent('Servers: *')
  expect(label).not.toContainElement(screen.getByText('First Server'))
})

it('in viewOnly shows No data available instead of the placeholder when nothing is selected', () => {
  renderComponent({
    viewOnly: true,
    withWrapper: false,
    hideLabel: true,
    value: [],
    placeholder: 'Search servers',
  })
  expect(screen.getByText('No data available')).toBeInTheDocument()
  expect(screen.queryByText('Search servers')).not.toBeInTheDocument()
  expect(screen.queryByText(/Servers/)).not.toBeInTheDocument()
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
})

it('in viewOnly keeps showing a validation error under the read-only box', () => {
  renderComponent({
    viewOnly: true,
    value: [],
    showError: true,
    errorMessage: 'This field is required',
  })
  expect(screen.getByText('This field is required')).toBeInTheDocument()
})

it('on mobile hides the tag-remove and field-remove buttons while keeping the value and input', () => {
  mockIsMobile = true
  const options: AutocompleteOption[] = [{ value: 'dn-1', label: 'First Server' }]
  renderComponent({ value: ['dn-1'], options, onRemoveField: jest.fn() })
  expect(screen.getByText('First Server')).toBeInTheDocument()
  expect(screen.getByRole('combobox')).toBeInTheDocument()
  const tag = screen.getByTitle('First Server')
  expect(within(tag).queryByRole('button')).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
})

describe('help icon', () => {
  const helpIcon = (container: HTMLElement, entry: string) =>
    container.querySelector(`svg[data-tooltip-id="${entry}"]`)

  it('falls back to the field name when no doc_entry is given', () => {
    const { container } = renderComponent({ name: 'grantTypes', doc_category: 'openid_client' })
    expect(helpIcon(container, 'grantTypes')).toBeInTheDocument()
  })

  it('prefers an explicit doc_entry over the field name', () => {
    const { container } = renderComponent({
      name: 'attributes.ropcScripts',
      doc_category: 'openid_client',
      doc_entry: 'ropcScripts',
    })
    expect(helpIcon(container, 'ropcScripts')).toBeInTheDocument()
  })

  it('stays hidden when the documentation key does not exist', () => {
    const { container } = renderComponent({ doc_category: 'openid_client' })
    expect(helpIcon(container, NAME)).not.toBeInTheDocument()
  })

  it('shows the category text directly when isDirect is set', () => {
    const { container } = renderComponent({ doc_category: 'Free-form description', isDirect: true })
    expect(helpIcon(container, NAME)).toBeInTheDocument()
  })
})
