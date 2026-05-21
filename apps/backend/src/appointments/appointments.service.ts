import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import { Appointment } from './appointment.entity';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { AppointmentStatus } from '../common/enums';

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectRepository(Appointment)
    private repo: Repository<Appointment>,
  ) {}

  async create(dto: CreateAppointmentDto) {
    const appt = this.repo.create({
      scheduledAt: new Date(dto.scheduledAt),
      notes: dto.notes ?? `Created for ${dto.customerName}`,
      status: AppointmentStatus.PENDING,
      source: 'web',
    });
    return this.repo.save(appt);
  }

  findAll() {
    return this.repo.find({ order: { scheduledAt: 'ASC' } });
  }

  async findOne(id: string) {
    const appt = await this.repo.findOneBy({ id });
    if (!appt) throw new NotFoundException('Appointment not found');
    return appt;
  }

  async update(id: string, dto: UpdateAppointmentDto) {
    const appt = await this.findOne(id);
    Object.assign(appt, dto);
    return this.repo.save(appt);
  }

  async remove(id: string) {
    const appt = await this.findOne(id);
    return this.repo.remove(appt);
  }

  async checkDoctorAvailability(data: { doctorId: string; startTime?: string; date?: string }) {
    const start = new Date(data.startTime ?? data.date);
    if (Number.isNaN(start.getTime())) {
      throw new BadRequestException('A valid startTime or date is required');
    }

    const end = new Date(start.getTime() + 30 * 60 * 1000);
    const previousSlotStart = new Date(start.getTime() - 30 * 60 * 1000);
    const existing = await this.repo.findOne({
      where: {
        doctorId: data.doctorId,
        scheduledAt: Raw((alias) => `${alias} >= :previousSlotStart AND ${alias} < :end`, {
          previousSlotStart,
          end,
        }),
      },
      order: { scheduledAt: 'ASC' },
    });

    return {
      available: !existing,
      doctorId: data.doctorId,
      checkedAt: start,
    };
  }

  async bookAppointment(data: {
    patientId: string;
    doctorId: string;
    startTime: string;
    type?: string;
    notes?: string;
  }) {
    const appt = this.repo.create({
      patientId: data.patientId,
      doctorId: data.doctorId,
      scheduledAt: new Date(data.startTime),
      status: AppointmentStatus.CONFIRMED,
      source: data.type ?? 'voice',
      notes: data.notes,
    });
    return this.repo.save(appt);
  }

  async cancelAppointment(data: { appointmentId: string; reason?: string }) {
    const appt = await this.findOne(data.appointmentId);
    appt.status = AppointmentStatus.CANCELLED;
    appt.cancelReason = data.reason;
    return this.repo.save(appt);
  }

  async rescheduleAppointment(data: { appointmentId: string; newStartTime?: string; newScheduledAt?: string }) {
    const appt = await this.findOne(data.appointmentId);
    appt.scheduledAt = new Date(data.newStartTime ?? data.newScheduledAt);
    appt.status = AppointmentStatus.RESCHEDULED;
    return this.repo.save(appt);
  }
}
