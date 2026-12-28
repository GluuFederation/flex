import { render, screen } from '@testing-library/react'
import GluuInputRow from '../GluuInputRow'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'

it('Should show the input with proper text', () => {
  const LABEL = 'fields.application_type'
  const NAME = 'application_type'
  const VALUE = 'Public'

  render(
    <AppTestWrapper>
      <GluuInputRow label={LABEL} value={VALUE} name={NAME} />
    </AppTestWrapper>,
  )
  expect(screen.getByText(/Application Type/i)).toBeInTheDocument()
  expect(screen.getByDisplayValue(VALUE).id).toBe(NAME)
})

it('shows No data available instead of the prompt when an empty field is read-only', () => {
  render(
    <AppTestWrapper>
      <GluuInputRow
        label="fields.description"
        name="description"
        value=""
        placeholder="Enter description"
        disabled
      />
    </AppTestWrapper>,
  )
  expect(screen.getByPlaceholderText('No data available')).toBeDisabled()
  expect(screen.queryByPlaceholderText('Enter description')).not.toBeInTheDocument()
})

it('does not call a read-only field empty while its value is loading', () => {
  render(
    <AppTestWrapper>
      <GluuInputRow label="fields.description" name="description" value="" disabled isLoading />
    </AppTestWrapper>,
  )
  expect(screen.getByRole('textbox')).not.toHaveAttribute('placeholder')
})

it('keeps the prompt placeholder when the field is editable', () => {
  render(
    <AppTestWrapper>
      <GluuInputRow
        label="fields.description"
        name="description"
        value=""
        placeholder="Enter description"
      />
    </AppTestWrapper>,
  )
  expect(screen.getByPlaceholderText('Enter description')).toBeEnabled()
})

it('names the field from its label, so a read-only value is not left unlabelled', () => {
  render(
    <AppTestWrapper>
      <GluuInputRow label="fields.description" name="description" value="Public" readOnly />
    </AppTestWrapper>,
  )
  expect(screen.getByRole('textbox')).toHaveAccessibleName('Description')
})

it('leaves room for the eye icon next to a password', () => {
  render(
    <AppTestWrapper>
      <GluuInputRow label="fields.password" name="password" type="password" value="secret" />
    </AppTestWrapper>,
  )
  expect(screen.getByRole('button', { name: 'Show password' })).toBeInTheDocument()
  expect(getComputedStyle(screen.getByTestId('password')).paddingRight).toBe('52px')
})

it('reserves no space for the eye icon when it is not shown', () => {
  render(
    <AppTestWrapper>
      <GluuInputRow
        label="fields.password"
        name="password"
        type="password"
        value="secret"
        disabled
      />
    </AppTestWrapper>,
  )
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(getComputedStyle(screen.getByTestId('password')).paddingRight).not.toBe('52px')
})
