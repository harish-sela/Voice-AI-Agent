"use client"
import React from 'react'

export default function AppointmentCard() {
  return (
    <div className="p-4 bg-white rounded-md">
      <h4 className="font-medium">Appointment Confirmation</h4>
      <div className="mt-2 text-sm text-gray-700">No appointment scheduled yet.</div>
      <div className="mt-4">
        <button className="px-3 py-2 bg-green-600 text-white rounded-md">Confirm</button>
      </div>
    </div>
  )
}
