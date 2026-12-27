/** Units as expressions the engine can read, so conversions are exact whenever the definitions are. */
export type Unit = { id: string; name: string; /** Size in the base unit. */ k: string; /** Added after scaling, for temperatures. */ plus?: string }
export type Quantity = { id: string; name: string; units: Unit[] }
const u = (id: string, name: string, k: string, plus?: string): Unit => ({ id, name, k, plus })
const q = (id: string, name: string, ...units: Unit[]): Quantity => ({ id, name, units })

/** The first unit of each quantity is its SI base unit. */
export const QUANTITIES: Quantity[] = [
  q('length', 'Length', u('m', 'metre', '1'), u('km', 'kilometre', '1000'), u('cm', 'centimetre', '1/100'), u('mm', 'millimetre', '1/1000'), u('µm', 'micrometre', '1e-6'), u('nm', 'nanometre', '1e-9'), u('in', 'inch', '0.0254'), u('ft', 'foot', '0.3048'), u('yd', 'yard', '0.9144'), u('mi', 'mile', '1609.344'), u('nmi', 'nautical mile', '1852'), u('au', 'astronomical unit', '149597870700'), u('ly', 'light-year', '9460730472580800'), u('pc', 'parsec', '149597870700*648000/pi')),
  q('mass', 'Mass', u('kg', 'kilogram', '1'), u('g', 'gram', '1/1000'), u('mg', 'milligram', '1e-6'), u('t', 'tonne', '1000'), u('lb', 'pound', '0.45359237'), u('oz', 'ounce', '0.45359237/16'), u('st', 'stone', '0.45359237*14'), u('tola', 'tola', '0.0116638038'), u('quintal', 'quintal', '100')),
  q('time', 'Time', u('s', 'second', '1'), u('ms', 'millisecond', '1/1000'), u('µs', 'microsecond', '1e-6'), u('ns', 'nanosecond', '1e-9'), u('min', 'minute', '60'), u('h', 'hour', '3600'), u('d', 'day', '86400'), u('wk', 'week', '604800'), u('yr', 'Julian year', '31557600')),
  q('temperature', 'Temperature', u('K', 'kelvin', '1'), u('°C', 'degree Celsius', '1', '273.15'), u('°F', 'degree Fahrenheit', '5/9', '459.67*5/9'), u('°R', 'degree Rankine', '5/9')),
  q('area', 'Area', u('m²', 'square metre', '1'), u('km²', 'square kilometre', '1e6'), u('cm²', 'square centimetre', '1e-4'), u('mm²', 'square millimetre', '1e-6'), u('ha', 'hectare', '10000'), u('acre', 'acre', '4046.8564224'), u('ft²', 'square foot', '0.09290304'), u('in²', 'square inch', '0.00064516'), u('mi²', 'square mile', '2589988.110336')),
  q('volume', 'Volume', u('m³', 'cubic metre', '1'), u('L', 'litre', '1/1000'), u('mL', 'millilitre', '1e-6'), u('ft³', 'cubic foot', '0.028316846592'), u('in³', 'cubic inch', '0.000016387064'), u('gal', 'US gallon', '0.003785411784'), u('imp gal', 'imperial gallon', '0.00454609'), u('US cup', 'US cup', '0.003785411784/16'), u('US fl oz', 'US fluid ounce', '0.003785411784/128')),
  q('speed', 'Speed', u('m/s', 'metre per second', '1'), u('km/h', 'kilometre per hour', '1/3.6'), u('mph', 'mile per hour', '0.44704'), u('kn', 'knot', '1852/3600'), u('ft/s', 'foot per second', '0.3048'), u('c', 'speed of light', '299792458')),
  q('acceleration', 'Acceleration', u('m/s²', 'metre per second squared', '1'), u('g₀', 'standard gravity', '9.80665'), u('ft/s²', 'foot per second squared', '0.3048')),
  q('force', 'Force', u('N', 'newton', '1'), u('kN', 'kilonewton', '1000'), u('MN', 'meganewton', '1e6'), u('kgf', 'kilogram-force', '9.80665'), u('lbf', 'pound-force', '4.4482216152605'), u('dyn', 'dyne', '1e-5')),
  q('pressure', 'Pressure and stress', u('Pa', 'pascal', '1'), u('kPa', 'kilopascal', '1000'), u('MPa', 'megapascal', '1e6'), u('GPa', 'gigapascal', '1e9'), u('bar', 'bar', '1e5'), u('atm', 'atmosphere', '101325'), u('psi', 'pound per square inch', '4.4482216152605/0.00064516'), u('mmHg', 'millimetre of mercury', '133.322387415')),
  q('energy', 'Energy', u('J', 'joule', '1'), u('kJ', 'kilojoule', '1000'), u('MJ', 'megajoule', '1e6'), u('kWh', 'kilowatt-hour', '3.6e6'), u('cal', 'calorie', '4.184'), u('kcal', 'kilocalorie', '4184'), u('eV', 'electronvolt', '1.602176634e-19'), u('BTU', 'British thermal unit', '1055.05585262')),
  q('power', 'Power', u('W', 'watt', '1'), u('mW', 'milliwatt', '1/1000'), u('kW', 'kilowatt', '1000'), u('MW', 'megawatt', '1e6'), u('hp', 'mechanical horsepower', '745.69987158227022'), u('PS', 'metric horsepower', '735.49875')),
  q('torque', 'Torque', u('N·m', 'newton metre', '1'), u('lbf·ft', 'pound-foot', '4.4482216152605*0.3048'), u('kgf·m', 'kilogram-force metre', '9.80665')),
  q('frequency', 'Frequency', u('Hz', 'hertz', '1'), u('kHz', 'kilohertz', '1000'), u('MHz', 'megahertz', '1e6'), u('GHz', 'gigahertz', '1e9'), u('THz', 'terahertz', '1e12'), u('rpm', 'revolution per minute', '1/60')),
  q('angle', 'Angle', u('rad', 'radian', '1'), u('°', 'degree', 'pi/180'), u('′', 'arcminute', 'pi/10800'), u('″', 'arcsecond', 'pi/648000'), u('turn', 'turn', '2*pi'), u('gon', 'gradian', 'pi/200')),
  q('data', 'Data', u('B', 'byte', '1'), u('bit', 'bit', '1/8'), u('kB', 'kilobyte', '1000'), u('MB', 'megabyte', '1e6'), u('GB', 'gigabyte', '1e9'), u('TB', 'terabyte', '1e12'), u('KiB', 'kibibyte', '1024'), u('MiB', 'mebibyte', '1024^2'), u('GiB', 'gibibyte', '1024^3'), u('TiB', 'tebibyte', '1024^4')),
  q('charge', 'Electric charge', u('C', 'coulomb', '1'), u('mC', 'millicoulomb', '1/1000'), u('µC', 'microcoulomb', '1e-6'), u('nC', 'nanocoulomb', '1e-9'), u('Ah', 'ampere-hour', '3600'), u('mAh', 'milliampere-hour', '3.6'), u('e', 'elementary charge', '1.602176634e-19')),
  q('current', 'Electric current', u('A', 'ampere', '1'), u('mA', 'milliampere', '1/1000'), u('µA', 'microampere', '1e-6'), u('kA', 'kiloampere', '1000')),
  q('voltage', 'Voltage', u('V', 'volt', '1'), u('mV', 'millivolt', '1/1000'), u('kV', 'kilovolt', '1000')),
  q('resistance', 'Resistance', u('Ω', 'ohm', '1'), u('mΩ', 'milliohm', '1/1000'), u('kΩ', 'kilohm', '1000'), u('MΩ', 'megohm', '1e6')),
  q('capacitance', 'Capacitance', u('F', 'farad', '1'), u('mF', 'millifarad', '1/1000'), u('µF', 'microfarad', '1e-6'), u('nF', 'nanofarad', '1e-9'), u('pF', 'picofarad', '1e-12')),
  q('inductance', 'Inductance', u('H', 'henry', '1'), u('mH', 'millihenry', '1/1000'), u('µH', 'microhenry', '1e-6'), u('nH', 'nanohenry', '1e-9')),
  q('luminance', 'Luminance', u('cd/m²', 'candela per square metre', '1'), u('fL', 'foot-lambert', '1/(pi*0.09290304)'), u('L', 'lambert', '10000/pi')),
  q('density', 'Density', u('kg/m³', 'kilogram per cubic metre', '1'), u('g/cm³', 'gram per cubic centimetre', '1000'), u('lb/ft³', 'pound per cubic foot', '0.45359237/0.028316846592')),
]
export const quantity = (id: string) => QUANTITIES.find((x) => x.id === id)!
export const convertExpr = (value: string, from: Unit, to: Unit) => `((${value})*(${from.k})+(${from.plus ?? 0})-(${to.plus ?? 0}))/(${to.k})`
