import React from 'react'
import { render, screen, fireEvent } from '@testing-library/react'
import { GluuDateRangeSelector } from '@/components/GluuDateRangeSelector'
import dayjs from 'dayjs'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'
import useMediaQuery from '@mui/material/useMediaQuery'
import { GluuDatePicker } from '@/components/GluuDatePicker'

jest.mock('@mui/material/useMediaQuery', () => ({ __esModule: true, default: jest.fn() }))
jest.mock('@/components/GluuDatePicker', () => ({ GluuDatePicker: jest.fn(() => null) }))

const PRESETS = [
  { labelKey: 'fields.date_preset_3m', value: 3 },
  { labelKey: 'fields.date_preset_6m', value: 6 },
  { labelKey: 'fields.date_preset_1y', value: 12 },
]

const baseProps = {
  headingKey: 'titles.usage_token_analytics',
  presets: PRESETS,
  startDate: dayjs('2024-01-01'),
  endDate: dayjs('2024-03-01'),
  selectedPreset: 3,
  onStartDateChange: jest.fn(),
  onEndDateChange: jest.fn(),
  onPresetSelect: jest.fn(),
  onApply: jest.fn(),
  isLoading: false,
  maxDate: dayjs('2024-03-31'),
}

const renderSelector = (props: Partial<typeof baseProps> = {}) =>
  render(<GluuDateRangeSelector {...baseProps} {...props} />, { wrapper: AppTestWrapper })

describe('GluuDateRangeSelector', () => {
  beforeEach(() => jest.clearAllMocks())

  it('renders a button for every preset', () => {
    renderSelector()
    expect(screen.getByRole('button', { name: '3 Months' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '6 Months' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '1 Year' })).toBeInTheDocument()
  })

  it.each(['3 Months', '6 Months', '1 Year'])('lets %s fill its share of the row', (name) => {
    renderSelector()
    const { width, minWidth } = screen.getByRole('button', { name }).style

    expect({ width, minWidth }).toEqual({ width: '100%', minWidth: '' })
  })

  it.each([true, false])('asks for the calendar button only on a phone (phone: %s)', (isPhone) => {
    jest.mocked(useMediaQuery).mockReturnValue(isPhone)
    renderSelector()

    expect(jest.mocked(GluuDatePicker).mock.lastCall?.[0]).toMatchObject({ forceIcon: isPhone })
  })

  it('makes the view button as tall as the date fields', () => {
    renderSelector()

    expect(screen.getByRole('button', { name: /view/i }).style.minHeight).toBe('38px')
  })

  it('calls onPresetSelect with the preset months when a preset is clicked', () => {
    const onPresetSelect = jest.fn()
    renderSelector({ onPresetSelect })
    fireEvent.click(screen.getByRole('button', { name: '6 Months' }))
    expect(onPresetSelect).toHaveBeenCalledWith(PRESETS[1].value)
  })

  it('calls onApply when the view button is clicked', () => {
    const onApply = jest.fn()
    renderSelector({ onApply })
    fireEvent.click(screen.getByRole('button', { name: /view/i }))
    expect(onApply).toHaveBeenCalledTimes(1)
  })

  it.each([
    ['an impossible date', { startDate: dayjs('not a date') }, 'Enter a valid date.'],
    ['a year that is still being typed', { startDate: dayjs('0202-01-01') }, 'Enter a valid date.'],
    [
      'a start after the end',
      { startDate: dayjs('2024-03-02') },
      'The start date must not be after the end date.',
    ],
    [
      'an end after the last allowed day',
      { endDate: dayjs('2024-04-01') },
      'The latest date you can choose is 03/31/2024.',
    ],
  ])('disables the view button and says why for %s', (_, dates, message) => {
    renderSelector(dates)
    expect(screen.getByRole('button', { name: /view/i })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
  })

  it('shows no message for a valid range', () => {
    renderSelector()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('allows a single day that is the last allowed one', () => {
    const lastDay = dayjs('2024-03-31')
    renderSelector({ startDate: lastDay.startOf('day'), endDate: lastDay.endOf('day') })
    expect(screen.getByRole('button', { name: /view/i })).toBeEnabled()
  })

  it('disables the view button while loading', () => {
    renderSelector({ isLoading: true })
    expect(screen.getByRole('button', { name: /view/i })).toBeDisabled()
  })
})
