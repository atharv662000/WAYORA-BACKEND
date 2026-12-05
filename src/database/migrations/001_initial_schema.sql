
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. User Roles
CREATE TABLE user_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    role_name VARCHAR(30) UNIQUE NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO user_roles (role_name)
VALUES ('admin'), ('driver'), ('passenger')
ON CONFLICT (role_name) DO NOTHING;

-- 2. Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(120) NOT NULL,
    phone VARCHAR(15) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE,
    password_hash TEXT NOT NULL,
    role_id UUID REFERENCES user_roles(id),
    is_active BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    failed_login_attempts INT DEFAULT 0,
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Vehicles
CREATE TABLE vehicles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    vehicle_type VARCHAR(30) NOT NULL,
    brand VARCHAR(80),
    model VARCHAR(80),
    registration_number VARCHAR(30) UNIQUE NOT NULL,
    seating_capacity INT NOT NULL CHECK (seating_capacity BETWEEN 1 AND 20),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Locations
CREATE TABLE locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    city VARCHAR(120),
    state VARCHAR(120),
    latitude NUMERIC(10,7),
    longitude NUMERIC(10,7),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Routes
CREATE TABLE routes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    start_location_id UUID REFERENCES locations(id),
    end_location_id UUID REFERENCES locations(id),
    distance_km NUMERIC(10,2),
    estimated_minutes INT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Route Stops
CREATE TABLE route_stops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    route_id UUID NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
    location_id UUID NOT NULL REFERENCES locations(id),
    stop_order INT NOT NULL,
    UNIQUE(route_id, stop_order)
);

-- 7. Rides
CREATE TABLE rides (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES users(id),
    vehicle_id UUID NOT NULL REFERENCES vehicles(id),
    route_id UUID NOT NULL REFERENCES routes(id),
    departure_time TIMESTAMPTZ NOT NULL,
    available_seats INT NOT NULL CHECK (available_seats >= 0),
    total_seats INT NOT NULL CHECK (total_seats > 0),
    price_per_seat NUMERIC(10,2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Bookings
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ride_id UUID NOT NULL REFERENCES rides(id),
    passenger_id UUID NOT NULL REFERENCES users(id),
    seats_booked INT NOT NULL CHECK (seats_booked > 0),
    total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(ride_id, passenger_id)
);

-- 9. Indexes
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_vehicles_user ON vehicles(user_id);
CREATE INDEX idx_routes_start ON routes(start_location_id);
CREATE INDEX idx_rides_driver ON rides(driver_id);
CREATE INDEX idx_rides_departure ON rides(departure_time);
CREATE INDEX idx_bookings_ride ON bookings(ride_id);
CREATE INDEX idx_bookings_passenger ON bookings(passenger_id);
