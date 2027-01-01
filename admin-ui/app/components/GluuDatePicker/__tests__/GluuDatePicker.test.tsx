import React from 'react'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { GluuDatePicker } from '@/components/GluuDatePicker/GluuDatePicker'
import { createDate } from '@/utils/dayjsUtils'
import AppTestWrapper from 'Routes/Apps/Gluu/Tests/Components/AppTestWrapper'

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <AppTestWrapper>{children}</AppTestWrapper>
)

// GluuDatePicker lazy-loads the MUI pickers, so a render has to clear the Suspense boundary
// before any field exists in the DOM.
const renderPicker = async (ui: React.ReactElement) => {
  const result = render(ui, { wrapper: Wrapper })
  await waitFor(() => expect(result.container.querySelector('input')).toBeInTheDocument())
  return result
}

// MUI X date pickers render a hidden <input> per field that carries the
// formatted value, plus a sectioned span group for editing. Reading the
// underlying input value is the reliable way to assert the displayed value.
const getInputs = (container: HTMLElement): HTMLInputElement[] =>
  Array.from(container.querySelectorAll('input'))

// The field label text is mirrored in both the <label> and the outline's
// <legend>, so match on the actual <label> element to stay unambiguous.
const getFieldLabels = (container: HTMLElement): string[] =>
  Array.from(container.querySelectorAll('label')).map((label) => label.textContent ?? '')

const openCalendarAndPickDay = (dayLabel: string): void => {
  const triggers = screen.getAllByRole('button', { name: /choose date/i })
  fireEvent.click(triggers[0])
  const day = screen.getAllByRole('gridcell').find((cell) => cell.textContent === dayLabel)
  if (day) {
    fireEvent.click(day)
  }
}

describe('GluuDatePicker (single mode)', () => {
  it('makes the field as tall as a standard button by default', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker mode="single" label="When" onChange={jest.fn()} />,
    )
    expect(container.querySelector('.MuiPickersInputBase-root')).toHaveStyle({ height: '38px' })
  })

  it('renders a single date field with the provided label', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker mode="single" label="Birth Date" onChange={jest.fn()} />,
    )
    expect(getFieldLabels(container)).toContain('Birth Date')
  })

  it('displays the passed value formatted with the default US format (MM/DD/YYYY)', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker
        mode="single"
        label="When"
        value={createDate('2024-01-15')}
        onChange={jest.fn()}
      />,
    )
    expect(getInputs(container)[0].value).toBe('01/15/2024')
  })

  it('renders an empty field when no value is provided', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker mode="single" label="When" onChange={jest.fn()} />,
    )
    expect(getInputs(container)[0].value).toBe('')
  })

  it('respects a custom display format', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker
        mode="single"
        label="When"
        value={createDate('2024-01-15')}
        dateFormat="YYYY-MM-DD"
        onChange={jest.fn()}
      />,
    )
    expect(getInputs(container)[0].value).toBe('2024-01-15')
  })

  it('exposes a "Choose date" trigger that opens a calendar', async () => {
    await renderPicker(<GluuDatePicker mode="single" label="When" onChange={jest.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: /choose date/i }))
    expect(screen.getByRole('grid')).toBeInTheDocument()
  })

  it('fires onChange when a day is selected from the calendar', async () => {
    const onChange = jest.fn()
    await renderPicker(
      <GluuDatePicker
        mode="single"
        label="When"
        value={createDate('2024-01-15')}
        onChange={onChange}
      />,
    )
    openCalendarAndPickDay('20')
    expect(onChange).toHaveBeenCalled()
  })
})

describe('GluuDatePicker (range mode)', () => {
  it('renders two fields with default Start Date / End Date labels', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker
        mode="range"
        startDate={null}
        endDate={null}
        onStartDateChange={jest.fn()}
        onEndDateChange={jest.fn()}
      />,
    )
    const labels = getFieldLabels(container)
    expect(labels).toContain('Start Date')
    expect(labels).toContain('End Date')
  })

  it('displays the start and end date values in their respective fields', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker
        mode="range"
        startDate={createDate('2024-03-01')}
        endDate={createDate('2024-03-31')}
        onStartDateChange={jest.fn()}
        onEndDateChange={jest.fn()}
      />,
    )
    const inputs = getInputs(container)
    expect(inputs[0].value).toBe('03/01/2024')
    expect(inputs[1].value).toBe('03/31/2024')
  })

  it('honors custom start/end date labels', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker
        mode="range"
        startDate={null}
        endDate={null}
        startDateLabel="From"
        endDateLabel="To"
        onStartDateChange={jest.fn()}
        onEndDateChange={jest.fn()}
      />,
    )
    const labels = getFieldLabels(container)
    expect(labels).toContain('From')
    expect(labels).toContain('To')
  })

  it('fires onStartDateChange when a day is picked in the start calendar', async () => {
    const onStartDateChange = jest.fn()
    await renderPicker(
      <GluuDatePicker
        mode="range"
        startDate={createDate('2024-04-01')}
        endDate={null}
        onStartDateChange={onStartDateChange}
        onEndDateChange={jest.fn()}
      />,
    )
    openCalendarAndPickDay('15')
    expect(onStartDateChange).toHaveBeenCalled()
  })

  it('renders title labels (not field labels) when labelAsTitle is set', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker
        mode="range"
        startDate={null}
        endDate={null}
        labelAsTitle
        layout="row"
        onStartDateChange={jest.fn()}
        onEndDateChange={jest.fn()}
      />,
    )
    // labelAsTitle renders the labels as standalone "Start Date:" / "End Date:" text
    expect(screen.getByText('Start Date:')).toBeInTheDocument()
    expect(screen.getByText('End Date:')).toBeInTheDocument()
    // and the field <label> elements are dropped
    expect(container.querySelectorAll('label')).toHaveLength(0)
  })
})

describe('GluuDatePicker (required range)', () => {
  it.each(['row', 'grid'] as const)(
    'marks both titles as required in the %s layout',
    async (layout) => {
      await renderPicker(
        <GluuDatePicker
          mode="range"
          labelAsTitle
          required
          layout={layout}
          startDate={null}
          endDate={null}
          onStartDateChange={jest.fn()}
          onEndDateChange={jest.fn()}
        />,
      )
      expect(screen.getByText('Start Date:')).toHaveTextContent('Start Date: *')
      expect(screen.getByText('End Date:')).toHaveTextContent('End Date: *')
    },
  )

  it('has no mark when the range is not required', async () => {
    await renderPicker(
      <GluuDatePicker
        mode="range"
        labelAsTitle
        startDate={null}
        endDate={null}
        onStartDateChange={jest.fn()}
        onEndDateChange={jest.fn()}
      />,
    )
    expect(screen.queryByText('*')).not.toBeInTheDocument()
  })
})

describe('GluuDatePicker (showTime format derivation)', () => {
  it('uses the datetime format in single mode when showTime is set', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker
        mode="single"
        label="When"
        showTime
        value={createDate('2024-01-15T13:45')}
        onChange={jest.fn()}
      />,
    )
    expect(getInputs(container)[0].value).toBe('15-01-2024 13:45')
  })

  it('uses the datetime format in range mode when showTime is set', async () => {
    const { container } = await renderPicker(
      <GluuDatePicker
        mode="range"
        showTime
        startDate={createDate('2024-03-01T08:30')}
        endDate={null}
        onStartDateChange={jest.fn()}
        onEndDateChange={jest.fn()}
      />,
    )
    expect(getInputs(container)[0].value).toBe('01-03-2024 08:30')
  })
})

describe('GluuDatePicker last selectable day', () => {
  it.each([
    ['rejects an end date after today', undefined, 'true'],
    ['accepts an end date up to the given last day', 1, 'false'],
  ])('%s', async (_, daysAhead, isInvalid) => {
    const tomorrow = createDate().add(1, 'day').endOf('day')
    await renderPicker(
      <GluuDatePicker
        mode="range"
        startDate={createDate().subtract(6, 'day')}
        endDate={tomorrow}
        maxDate={daysAhead ? tomorrow : undefined}
        onStartDateChange={jest.fn()}
        onEndDateChange={jest.fn()}
      />,
    )

    expect(screen.getByRole('group', { name: /end date/i })).toHaveAttribute(
      'aria-invalid',
      isInvalid,
    )
  })
})
