import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import User from './models/User';
import Vehicle from './models/Vehicle';
import VehicleStatusHistory from './models/VehicleStatusHistory';
import DamageReport from './models/DamageReport';
import CustodyLog from './models/CustodyLog';
import Customer from './models/Customer';
import Reservation from './models/Reservation';
import Sale from './models/Sale';

dotenv.config();

const seed = async () => {
    try {
        const uri = process.env.MONGODB_URI;
        if (!uri) {
            throw new Error('MONGODB_URI not set');
        }
        await mongoose.connect(uri);
        console.log('Connected to MongoDB');

        // Clear existing data
        await Promise.all([
            User.deleteMany({}),
            Vehicle.deleteMany({}),
            VehicleStatusHistory.deleteMany({}),
            DamageReport.deleteMany({}),
            CustodyLog.deleteMany({}),
            Customer.deleteMany({}),
            Reservation.deleteMany({}),
            Sale.deleteMany({}),
        ]);
        console.log('Cleared existing data');

        // Create users
        const hashedPassword = await bcrypt.hash('password123', 10);

        const users = await User.insertMany([
            { name: 'Mike Johnson', email: 'mike@dealer.com', password: hashedPassword, role: 'lot_helper' },
            { name: 'Sarah Williams', email: 'sarah@dealer.com', password: hashedPassword, role: 'lot_helper' },
            { name: 'Tom Davis', email: 'tom@dealer.com', password: hashedPassword, role: 'sales_agent' },
            { name: 'Lisa Chen', email: 'lisa@dealer.com', password: hashedPassword, role: 'sales_agent' },
            { name: 'James Wilson', email: 'james@dealer.com', password: hashedPassword, role: 'supervisor' },
        ]);
        console.log(`Created ${users.length} users`);

        const [mike, sarah, tom, lisa, james] = users;

        // Create vehicles
        const vehiclesData = [
            {
                vin: '1HGCM82633A004352', make: 'Honda', model: 'Accord', year: 2022,
                bodyStyle: 'sedan', engineType: 'gasoline', mileage: 25000, color: 'Silver',
                transmission: 'automatic', source: 'auction', acquisitionPrice: 18500,
                acquisitionDate: new Date('2024-01-10'), listPrice: 23500, status: 'listed',
                currentHolderId: tom._id, photos: [],
            },
            {
                vin: '5YJSA1E26MF123456', make: 'Tesla', model: 'Model 3', year: 2023,
                bodyStyle: 'sedan', engineType: 'electric', mileage: 12000, color: 'White',
                transmission: 'automatic', batteryCapacity: 75, source: 'trade-in',
                acquisitionPrice: 32000, acquisitionDate: new Date('2024-02-15'),
                listPrice: 38000, status: 'lot-ready', currentHolderId: lisa._id, photos: [],
            },
            {
                vin: '1FTFW1ET5DFC10312', make: 'Ford', model: 'F-150', year: 2021,
                bodyStyle: 'truck', engineType: 'gasoline', mileage: 45000, color: 'Blue',
                transmission: 'automatic', source: 'wholesale', acquisitionPrice: 28000,
                acquisitionDate: new Date('2024-01-20'), listPrice: 34000, status: 'inspecting',
                currentHolderId: mike._id, photos: [],
            },
            {
                vin: '2T1BURHE5JC067841', make: 'Toyota', model: 'Corolla', year: 2022,
                bodyStyle: 'sedan', engineType: 'hybrid', mileage: 18000, color: 'Red',
                transmission: 'cvt', source: 'private-seller', acquisitionPrice: 16000,
                acquisitionDate: new Date('2024-03-01'), listPrice: 21000, status: 'listed',
                currentHolderId: tom._id, photos: [],
            },
            {
                vin: 'JN1TBNT30Z0000001', make: 'Nissan', model: 'Rogue', year: 2023,
                bodyStyle: 'suv', engineType: 'gasoline', mileage: 8000, color: 'Black',
                transmission: 'automatic', source: 'auction', acquisitionPrice: 24000,
                acquisitionDate: new Date('2024-02-28'), listPrice: 29000, status: 'reconditioning',
                currentHolderId: sarah._id, photos: [],
            },
            {
                vin: 'WVWZZZ3CZWE123456', make: 'Volkswagen', model: 'Golf', year: 2020,
                bodyStyle: 'hatchback', engineType: 'gasoline', mileage: 52000, color: 'Green',
                transmission: 'manual', source: 'trade-in', acquisitionPrice: 12000,
                acquisitionDate: new Date('2024-01-05'), listPrice: 16500, status: 'listed',
                currentHolderId: lisa._id, photos: [],
            },
            {
                vin: '1G1YY22G965108900', make: 'Chevrolet', model: 'Corvette', year: 2021,
                bodyStyle: 'coupe', engineType: 'gasoline', mileage: 15000, color: 'Yellow',
                transmission: 'manual', source: 'private-seller', acquisitionPrice: 45000,
                acquisitionDate: new Date('2024-03-10'), status: 'acquired',
                currentHolderId: mike._id, photos: [],
            },
            {
                vin: '5FNRL6H71NB012345', make: 'Honda', model: 'Odyssey', year: 2022,
                bodyStyle: 'van', engineType: 'gasoline', mileage: 30000, color: 'Gray',
                transmission: 'automatic', source: 'auction', acquisitionPrice: 26000,
                acquisitionDate: new Date('2024-02-01'), listPrice: 32000, status: 'listed',
                currentHolderId: tom._id, photos: [],
            },
            {
                vin: 'WBA3A5G59DNP26078', make: 'BMW', model: 'X5', year: 2023,
                bodyStyle: 'suv', engineType: 'diesel', mileage: 5000, color: 'White',
                transmission: 'automatic', source: 'wholesale', acquisitionPrice: 48000,
                acquisitionDate: new Date('2024-03-15'), listPrice: 58000, status: 'listed',
                currentHolderId: lisa._id, photos: [],
            },
            {
                vin: 'KMHD84LF2MU123456', make: 'Hyundai', model: 'Elantra', year: 2021,
                bodyStyle: 'sedan', engineType: 'gasoline', mileage: 38000, color: 'Blue',
                transmission: 'automatic', source: 'trade-in', acquisitionPrice: 14000,
                acquisitionDate: new Date('2024-01-25'), listPrice: 18500, status: 'sold',
                currentHolderId: null, photos: [],
            },
        ];

        const vehicles = await Vehicle.insertMany(vehiclesData as any[]);
        console.log(`Created ${vehicles.length} vehicles`);

        // Create status histories
        const statusHistories: any[] = [];
        for (const v of vehicles) {
            statusHistories.push({
                vehicleId: v._id,
                fromStatus: null,
                toStatus: 'acquired',
                changedBy: mike._id,
                note: 'Vehicle acquired',
                changedAt: v.acquisitionDate,
            });

            if (['inspecting', 'reconditioning', 'lot-ready', 'listed', 'reserved', 'sold', 'handed-over'].includes(v.status)) {
                statusHistories.push({
                    vehicleId: v._id,
                    fromStatus: 'acquired',
                    toStatus: 'inspecting',
                    changedBy: mike._id,
                    note: 'Sent for inspection',
                    changedAt: new Date(new Date(v.acquisitionDate).getTime() + 1 * 86400000),
                });
            }
            if (['reconditioning', 'lot-ready', 'listed', 'reserved', 'sold', 'handed-over'].includes(v.status)) {
                statusHistories.push({
                    vehicleId: v._id,
                    fromStatus: 'inspecting',
                    toStatus: v.status === 'reconditioning' ? 'reconditioning' : 'lot-ready',
                    changedBy: sarah._id,
                    note: v.status === 'reconditioning' ? 'Needs reconditioning' : 'Inspection passed',
                    changedAt: new Date(new Date(v.acquisitionDate).getTime() + 3 * 86400000),
                });
            }
            if (['lot-ready', 'listed', 'reserved', 'sold', 'handed-over'].includes(v.status) && v.status !== 'reconditioning') {
                // Already handled
            }
            if (['listed', 'reserved', 'sold', 'handed-over'].includes(v.status)) {
                statusHistories.push({
                    vehicleId: v._id,
                    fromStatus: 'lot-ready',
                    toStatus: 'listed',
                    changedBy: tom._id,
                    note: 'Listed for sale',
                    changedAt: new Date(new Date(v.acquisitionDate).getTime() + 5 * 86400000),
                });
            }
            if (['sold', 'handed-over'].includes(v.status)) {
                statusHistories.push({
                    vehicleId: v._id,
                    fromStatus: 'listed',
                    toStatus: 'sold',
                    changedBy: tom._id,
                    note: 'Vehicle sold',
                    changedAt: new Date(new Date(v.acquisitionDate).getTime() + 15 * 86400000),
                });
            }
        }
        await VehicleStatusHistory.insertMany(statusHistories);
        console.log(`Created ${statusHistories.length} status history entries`);

        // Create custody logs
        const custodyLogs: any[] = [];
        for (const v of vehicles) {
            custodyLogs.push({
                vehicleId: v._id,
                fromUserId: null,
                toUserId: mike._id,
                reason: 'Initial acquisition',
                startedAt: v.acquisitionDate,
                endedAt: new Date(new Date(v.acquisitionDate).getTime() + 2 * 86400000),
            });
            if (v.currentHolderId && v.currentHolderId.toString() !== mike._id.toString()) {
                custodyLogs.push({
                    vehicleId: v._id,
                    fromUserId: mike._id,
                    toUserId: v.currentHolderId,
                    reason: 'Reassigned for processing',
                    startedAt: new Date(new Date(v.acquisitionDate).getTime() + 2 * 86400000),
                });
            }
        }
        await CustodyLog.insertMany(custodyLogs);
        console.log(`Created ${custodyLogs.length} custody log entries`);

        // Create some damage reports
        const damageReports = [
            {
                vehicleId: vehicles[2]._id, // Ford F-150
                location: 'front-bumper',
                severity: 'moderate',
                description: 'Dent and paint scrape on front bumper, approximately 6 inches long',
                photos: [],
                status: 'open',
                discoveredAt: new Date('2024-01-22'),
                reporterId: mike._id,
                attribution: 'source-chargeback',
                estimatedCost: 800,
            },
            {
                vehicleId: vehicles[4]._id, // Nissan Rogue
                location: 'rear-left-door',
                severity: 'minor',
                description: 'Small scratch on rear left door panel, barely visible',
                photos: [],
                status: 'assessed',
                discoveredAt: new Date('2024-03-02'),
                reporterId: sarah._id,
                attribution: 'source-chargeback',
                estimatedCost: 250,
            },
            {
                vehicleId: vehicles[0]._id, // Honda Accord
                location: 'windshield',
                severity: 'major',
                description: 'Crack in windshield from road debris, needs full replacement',
                photos: [],
                status: 'in-repair',
                discoveredAt: new Date('2024-02-10'),
                reporterId: mike._id,
                attribution: 'dealership-cost',
                estimatedCost: 450,
                actualCost: 500,
            },
        ];
        await DamageReport.insertMany(damageReports);
        console.log(`Created ${damageReports.length} damage reports`);

        // Create customers
        const customers = await Customer.insertMany([
            { name: 'John Smith', phone: '555-0101', email: 'john@example.com' },
            { name: 'Mary Johnson', phone: '555-0102', email: 'mary@example.com' },
            { name: 'Robert Brown', phone: '555-0103', email: 'robert@example.com' },
        ]);
        console.log(`Created ${customers.length} customers`);

        // Create a sale for the Hyundai Elantra
        const hyundai = vehicles[9]; // The sold one
        await Sale.create({
            vehicleId: hyundai._id,
            customerId: customers[0]._id,
            salesAgentId: tom._id,
            finalPrice: 17500,
            tradeInVehicle: '2015 Honda Civic',
            tradeInValue: 3000,
            soldAt: new Date('2024-02-10'),
            handedOverAt: new Date('2024-02-12'),
        });
        console.log('Created 1 sale record');

        console.log('\n✅ Seed completed successfully!');
        console.log('\nTest credentials:');
        console.log('  Lot Helper:   mike@dealer.com / password123');
        console.log('  Lot Helper:   sarah@dealer.com / password123');
        console.log('  Sales Agent:  tom@dealer.com / password123');
        console.log('  Sales Agent:  lisa@dealer.com / password123');
        console.log('  Supervisor:   james@dealer.com / password123');

        process.exit(0);
    } catch (error) {
        console.error('Seed error:', error);
        process.exit(1);
    }
};

seed();
